// Scratch-daemon harness for the E2E suite.
//
// Specs never call startScratchDaemon() themselves: helpers/fixtures.ts wraps it as the
// `daemon` fixture (fresh per test), `startDaemon` (runtime-computed options) and
// `fileDaemon()` (one per file), and web/scripts/e2e-lint.sh fails a spec that bypasses
// them. Each start is a fresh port + fresh temp data dir + a freshly spawned `bin/musterd`
// process, per docs/conventions.md's "never attach to an existing server" rule. Nothing
// here talks to Vite.
//
// Every scratch daemon gets its own dedicated tmux socket — a filesystem *path* inside the
// scratch data dir (`-S`, never `-L muster`, never the user's default server — CLAUDE.md
// hard rule), so every tmux server this harness starts lives, and dies, inside a directory
// the harness already deletes — and a stub `claude` binary passed via `-claude-bin` (one
// file shared by the whole run, see ensureSharedStubClaude), so `POST /api/sessions`
// really spawns a tmux window without ever launching a real `claude` process. The stub
// echoes its input for the terminal bridge (see STUB_CLAUDE_SCRIPT) and never exits on its
// own — pane-liveness tests control death explicitly via `tmux kill-window`.
import { type ChildProcess, execFile, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { constants as fsConstants } from "node:fs";
import {
  access,
  chmod,
  copyFile,
  link,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rename,
  rm,
  utimes,
  writeFile,
} from "node:fs/promises";
import { createServer as createHttpServer, type Server as HttpServer } from "node:http";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const here = fileURLToPath(new URL(".", import.meta.url));
// web/e2e/helpers -> repo root
const repoRoot = resolve(here, "../../..");
const musterdBin = join(repoRoot, "bin", "musterd");
// Tags every scratch dir with the worktree that made it, so orch-cleanup.sh sweeps only its
// own tree's dirs and processes; the script derives the same tag from the same root path.
export const scratchOwner = createHash("sha256").update(repoRoot).digest("hex").slice(0, 8);
// The disk-override fixture every non-embedded spec in this
// suite uses now points at the daemon's new build output (internal/webui/assets), not
// the retired web/dist — the flag was always passed explicitly, but the path it named
// stopped being produced once web-impl repointed vite.config.ts's outDir.
const webDist = join(repoRoot, "internal", "webui", "assets");

interface TokensFile {
  dashboardUrl: string;
  uiToken: string;
  ingestToken: string;
}

/** `-on-exit` values: `ask` is the daemon's own default when the flag is omitted
 * entirely, so `start()`'s `onExit` option defaults to `undefined` (no flag passed) rather
 * than the string `"ask"` — that keeps the default-flag path exercised by every spec that
 * doesn't set it. */
export type OnExitPolicy = "ask" | "leave" | "kill";

/**
 * What the harness's stub `claude` answers to `--version` by default (see
 * STUB_CLAUDE_SCRIPT). The daemon parses the leading semver ("2.0.0") for the masthead
 * and its version classification; the suffix keeps it from ever being mistaken for a
 * real Claude Code build. A per-run
 * `stubClaudeVersion` option overrides this via the environment (see below) without
 * changing this constant, which several existing specs (e.g. shell.spec.ts's
 * `/claude\s+2\./i` assertion) still rely on as the unset-knob default.
 */
export const STUB_CLAUDE_VERSION = "2.0.0-e2e-stub";

/**
 * The fake `claude` musterd spawns (the `-claude-bin` seam), upgraded
 * from a plain sleep loop to an echo loop so the terminal bridge has something
 * deterministic to stream both directions: it prints `MUSTER-STUB-READY` (the readback
 * token) once at startup, then `stub-echo:<line>` for every line it reads from its
 * controlling pty (the round trip), then — once stdin hits EOF, which only happens when
 * the pane itself is torn down — falls into the old sleep-forever loop. Liveness tests
 * still kill the tmux window explicitly rather than relying on the stub to exit
 * on its own. No real `claude` binary is ever invoked by this harness (CLAUDE.md hard rule).
 *
 * The `--version` branch now reads two environment
 * variables at RUN time rather than answering a value baked into the script's own bytes
 * — `ensureSharedStubClaude` keys the on-disk file by the script's content hash, so one
 * shared file must be able to answer differently per scratch daemon. `-claude-bin`'s
 * argv is otherwise identical for every daemon; only the environment `spawnAndWait`
 * passes differs.
 */
const STUB_CLAUDE_SCRIPT = [
  "#!/bin/sh",
  // The daemon's startup version check runs `<-claude-bin> --version` (never the real
  // claude from a test); answer it and exit, or the stub below would sit in its read
  // loop for the daemon's whole version-check timeout on every start.
  `if [ "$1" = "--version" ]; then`,
  // MUSTER_E2E_STUB_VERSION_FAIL set (to anything) means "answer like a broken
  // install": exit non-zero, print nothing — `stubClaudeVersionFails`.
  `  if [ -n "\${MUSTER_E2E_STUB_VERSION_FAIL:-}" ]; then exit 1; fi`,
  // MUSTER_E2E_STUB_VERSION_DELAY_SECONDS set means "answer like the first run of a newly
  // written binary": hold the reply that many seconds first
  // (`stubClaudeVersionDelaySeconds`).
  `  if [ -n "\${MUSTER_E2E_STUB_VERSION_DELAY_SECONDS:-}" ]; then sleep "$MUSTER_E2E_STUB_VERSION_DELAY_SECONDS"; fi`,
  // Otherwise reply shape-faithful to a real install's "2.1.246 (Claude Code)" — the
  // masthead and the daemon's classification both parse only the leading
  // major.minor.patch, ignoring the "-e2e-stub" suffix — using
  // MUSTER_E2E_STUB_VERSION when the caller set one (`stubClaudeVersion`),
  // else the shared default above.
  `  echo "\${MUSTER_E2E_STUB_VERSION:-${STUB_CLAUDE_VERSION}} (Claude Code)"`,
  "  exit 0",
  "fi",
  // The daemon's per-launch model-catalog pre-check
  // runs `<claude> --bare --no-session-persistence --model <model> -p ''` before every
  // launch (kb:fact/model-catalog-precheck-zero-token). Without this branch that argv
  // falls straight into the read loop below with stdin already at EOF, hanging until
  // the 5s bound on every single E2E launch once the daemon wires the check in. A
  // model starting with `muster-e2e-unrecognized` gets the measured catalog-refusal
  // sentence on stderr; every other model passes through clean and exit 1 either way,
  // matching the real binary's "the sentence is the only signal" contract.
  //
  // `GET /api/models` (kb:anchor/models.check) checks
  // arbitrary preset names (sonnet/opus/haiku/fable), which the prefix rule above can't
  // mark unrecognised — a per-run list of exact names, `MUSTER_E2E_STUB_UNRECOGNIZED_MODELS`
  // (space-separated, `ScratchDaemonOptions.stubUnrecognizedModels`), is checked alongside
  // it so a scratch daemon can make any preset the catalog "doesn't describe".
  `if [ "$1" = "--bare" ]; then`,
  `  model=""`,
  `  prev=""`,
  `  for arg in "$@"; do`,
  `    if [ "$prev" = "--model" ]; then model="$arg"; fi`,
  `    prev="$arg"`,
  `  done`,
  `  unrecognized=0`,
  `  case "$model" in`,
  `    muster-e2e-unrecognized*) unrecognized=1 ;;`,
  `  esac`,
  `  for stubbed in \${MUSTER_E2E_STUB_UNRECOGNIZED_MODELS:-}; do`,
  `    if [ "$stubbed" = "$model" ]; then unrecognized=1; fi`,
  `  done`,
  `  if [ "$unrecognized" = "1" ]; then`,
  `    echo "\\"$model\\" isn't described by this version's model catalog; update Claude Code, or map it with behavesAs on a modelPicker row." >&2`,
  `  fi`,
  '  echo "Error: Input must be provided either through stdin or as a prompt argument when using --print" >&2',
  "  exit 1",
  "fi",
  'echo "MUSTER-STUB-READY"',
  "while IFS= read -r line; do",
  '  echo "stub-echo:$line"',
  "done",
  "while true; do sleep 3600; done",
  "",
].join("\n");

/**
 * One stub file per run, shared by every scratch daemon, at a path keyed by the script's
 * content hash — never one fresh file per daemon. Measured 2026-09-06 (test-strategy):
 * macOS charges the FIRST exec of a newly written executable ~270 ms (a per-inode
 * assessment) and serialises those assessments, so six daemons starting their version
 * checks at once each waited 0.8–2.3 s where the real binary took 0.15 s; every session
 * launch paid the same tax on its own stub. A shared file pays it once per run.
 * The directory keeps the deliberate space of the data dir (see start()) so the
 * `-claude-bin` argv path stays a space-bearing one. Written atomically (temp + rename)
 * because Playwright workers race to create it.
 */
async function ensureSharedStubClaude(): Promise<string> {
  const hash = createHash("sha256").update(STUB_CLAUDE_SCRIPT).digest("hex").slice(0, 16);
  const dir = join(tmpdir(), `muster e2e-stub-${hash}`);
  const path = join(dir, "claude");
  try {
    await access(path, fsConstants.X_OK);
    return path;
  } catch {
    // fall through: not there yet (or not executable) — (re)create it
  }
  await mkdir(dir, { recursive: true });
  const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, STUB_CLAUDE_SCRIPT, { mode: 0o755 });
  await rename(tmp, path);
  return path;
}

/**
 * `-issue-repo` value the harness passes
 * unconditionally for every scratch daemon, regardless of whether a given test cares
 * about the feature. Deliberately NOT the daemon's own default (`Zalaras/muster`) —
 * a distinct, obviously-fake identifier means no scratch run's response can ever be
 * confused with the real repo, and tests get a fixed string to assert `Filed
 * <owner>/<repo>#<n>` against without depending on the daemon's production default.
 */
export const ISSUE_REPO_FIXTURE = "muster-e2e/fake-repo";

/**
 * Every scratch daemon that doesn't opt into a real fake
 * GitHub server (helpers/ghapi.ts's `FakeGitHubAPI`) still gets `-issue-api-url` pointed
 * somewhere — this run-local stub, which 403s every request with a loud, diagnosable
 * body. Never the real GitHub API host; never silently unset (an unset `-issue-api-url` means
 * the flag is empty, which *disables* the feature rather than reaching a real
 * host — but E2E always passes a live URL so `POST /api/issue/captures` still works for
 * tests that don't care about the filing step).
 */
async function writeOpenRecorder(daemon: ScratchDaemon): Promise<void> {
  const record = join(daemon.dataDir, "open-record.txt").replace(/'/g, "'\\''");
  await writeFile(daemon.openCmdPath, `#!/bin/sh\nprintf '%s\\n' "$*" >> '${record}'\n`, "utf-8");
  await chmod(daemon.openCmdPath, 0o755);
}

async function startIssueDenyStub(): Promise<{ server: HttpServer; url: string }> {
  return await new Promise((resolvePromise, reject) => {
    const server = createHttpServer((_req, res) => {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ message: "e2e: no fake GitHub configured for this test" }));
    });
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address && typeof address === "object") {
        resolvePromise({ server, url: `http://127.0.0.1:${address.port}` });
      } else {
        reject(new Error("issue deny stub could not bind a port"));
      }
    });
  });
}

/**
 * Options for `ScratchDaemon.writeTranscript()` — see that method for what each option
 * omitted vs. present means (kb:fact/transcript-session-lines).
 */
export interface TranscriptFixtureOpts {
  /** `ai-title` line's value — Claude Code's own generated title. Omit for the "no title"
   * fixture (stub/quit-before-turn transcript, edge case 3). */
  title?: string;
  /** `custom-title` line's value, written for `--name` — takes precedence over `title`
   * per the daemon's "last custom-title, else last ai-title" rule; a test exercising
   * that precedence passes both. */
  customTitle?: string;
  /** `last-prompt` line's value. */
  lastPrompt?: string;
  /**
   * One `assistant` line per entry, in order, each carrying the top-level
   * `"effort": "<level>"` that kb:fact/resume-does-not-restore-effort measured on every assistant
   * line of a completed turn — `null` writes that line without the key. The LAST entry is the
   * one a Resume-tab resume reads. Each line carries `message.model` when `model` is set. It
   * replaces the single `assistant` line `model` alone writes; omit it for no effort recorded.
   */
  assistantEfforts?: readonly (string | null)[];
  /** `permission-mode` line's value. Omit for the "no permission-mode line recorded"
   * fixture (the `default`-fallback path). */
  permissionMode?: string;
  /** The `assistant` line's `message.model` value. Omit to write no `assistant` line at
   * all (a stub transcript never completed a turn). */
  model?: string;
  /** This file's mtime — `GET /api/past-sessions`'s `lastActiveAt`/ordering field. Omit to
   * leave the real write-time mtime (fine for a single fixture; a test building several
   * for a newest-first assertion should pass distinct, explicit values instead). */
  mtime?: Date;
}

export interface ScratchDaemonOptions {
  onExit?: OnExitPolicy;
  /**
   * Test seam: `-usage-poll` duration string (e.g. `"0"` to
   * exercise the disabled-poller path). Omit to leave the daemon's own 5m default —
   * every test still observes the poller's immediate on-Start fetch, so a short
   * interval is rarely needed and no spec here relies on a second, timer-driven tick.
   */
  usagePoll?: string;
  /**
   * Test seam: `-repo-poll` duration string. The daemon's
   * own default is 5s, too slow for a checkout to show inside the 15 s expect timeout
   * with margin across a soak, so specs asserting a polled branch pass a short interval
   * (e.g. `"200ms"`); `"0"` disables the timer, leaving only the nudge a reported move
   * triggers. Omit to leave the daemon's default.
   */
  repoPoll?: string;
  /**
   * Test seam: `-usage-api-url` base, pointed at a
   * `FakeUsageAPI` (helpers/usageapi.ts) so this run's poller never reaches
   * api.anthropic.com. Omit to leave the daemon's real default — still safe, because
   * `usageTokenPath` is always a scratch path (see below), so every run without
   * `usageTokenContent` fails at the credentials step before any network call.
   */
  usageApiURL?: string;
  /**
   * JSON content to write to the scratch `-usage-token-file` before spawning — the
   * `{"claudeAiOauth":{"accessToken":"…"}}` shape `internal/claudecode` reads
   * (docs/history/spikes/canary-fields.md; use helpers/usageapi.ts's `credentialsFileContent`). Omit
   * to leave the file absent — the "no-credentials" fixture.
   */
  usageTokenContent?: string;
  /**
   * Test seam: the embedded-serving fixture. When true,
   * this run copies `bin/musterd` into the scratch data dir, spawns that copy with
   * `cwd` set to the data dir, and omits `-web-dist` entirely — proving the binary
   * serves its `go:embed`-ed dashboard rather than a disk directory. The scratch data
   * dir is an OS tmpdir this harness creates fresh per run, so it genuinely contains no
   * `web/` or `internal/` tree next to the scratch binary. Omit (default false) to
   * keep every other spec's existing disk-override behaviour, passing `-web-dist`
   * pointed at `webDist` exactly as before.
   */
  serveEmbedded?: boolean;
  /**
   * `-issue-api-url` base, pointed at a
   * `FakeGitHubAPI` (helpers/ghapi.ts) so a filing test never reaches the real GitHub API host.
   * Omit to get this run's own per-run deny stub (`startIssueDenyStub`), which answers
   * every request `403 {"message":"e2e: no fake GitHub configured for this test"}` —
   * loud and diagnosable, never the real host. Either way the flag is passed
   * unconditionally.
   */
  issueApiURL?: string;
  /**
   * Plain-text content (the trimmed-contents-are-the-token shape — unlike
   * `-usage-token-file`'s JSON) written to the scratch `-issue-token-file` before
   * spawning. Omit to leave the file absent — safe for every test that never calls
   * `POST /api/issues` (capture-only assertions), since `-issue-token-file` is still
   * passed unconditionally so `gh` is never executed regardless.
   */
  issueTokenContent?: string;
  /**
   * Test seam: `-claude-theme-poll` duration
   * string (e.g. `"200ms"` for the fast-flip fixtures, or `"0"` to exercise the
   * disabled-poller path). Omit to leave the daemon's own 10s default —
   * most tests never need a second, timer-driven tick since `Start()`'s immediate first
   * tick already observes whatever's on disk at boot.
   */
  claudeThemePoll?: string;
  /**
   * JSON content written to the scratch `-claude-config-file` before spawning — stands
   * in for Claude Code's own global config file that `internal/claudecode/theme.go`'s
   * `ReadThemeFamily` reads (docs/history/spikes/canary-fields.md shape, e.g. `{"theme":"light"}`).
   * Omit to leave the file absent entirely — the "config file missing" fixture (edge
   * case 1), distinct from a present-but-keyless file (edge case 2, pass `"{}"`).
   */
  claudeConfigContent?: string;
  /**
   * Test seam: the binary to spawn instead of the
   * module-relative `bin/musterd` every other caller resolves. Harness-self-test-only —
   * it exists so `web/scripts/e2e-fixture-leak-check.mjs` can induce an unhealthy daemon
   * (a stub that never answers `/healthz`) without mutating `bin/musterd` itself, which
   * every concurrent build and E2E run (4 Playwright workers) also reads. Omit to keep
   * today's resolution byte-identical for every existing caller (`daemon`, `startDaemon`,
   * `fileDaemon()`) — no spec file may pass this.
   */
  musterdBinOverride?: string;
  /**
   * Test seam: the leading version the shared stub
   * `claude` echoes to `--version` for this run only (env var `MUSTER_E2E_STUB_VERSION`
   * — see STUB_CLAUDE_SCRIPT). Omit to leave the stub answering `STUB_CLAUDE_VERSION`
   * (today's unconditional default, still asserted verbatim by shell.spec.ts) —
   * `claude-version.spec.ts` computes a value from `observedVersionRange()` (the
   * verified ceiling, or the ceiling with its patch incremented) rather than hardcoding
   * either boundary here.
   */
  stubClaudeVersion?: string;
  /**
   * Test seam: when true, the stub's
   * `--version` branch exits 1 and prints nothing — a broken/missing-binary reply —
   * regardless of `stubClaudeVersion` (mutually exclusive in practice; the stub checks
   * this one first). Omit (default false/absent) for every other test's normal
   * version-answering stub.
   */
  stubClaudeVersionFails?: boolean;
  /**
   * Test seam: seconds the stub's `--version` branch sleeps before
   * answering (`MUSTER_E2E_STUB_VERSION_DELAY_SECONDS`), for this run only — the first run of
   * a newly written `claude` binary on macOS takes ~11 s with no CPU of its own. Omit for an
   * immediate answer.
   */
  stubClaudeVersionDelaySeconds?: number;
  /**
   * Test seam: exact model names the stub's `--bare`
   * branch answers as unrecognised (`MUSTER_E2E_STUB_UNRECOGNIZED_MODELS`, space-joined),
   * for `GET /api/models`/`POST /api/sessions` fixtures that need a *preset* (sonnet,
   * opus, haiku, fable) to fail the catalog check — the pre-existing
   * `muster-e2e-unrecognized*` prefix only covers a custom model's own free-text value.
   * Omit (default `[]`) to leave the stub answering every preset as recognised.
   */
  stubUnrecognizedModels?: string[];
  /**
   * Test seam: `-update-base-url` base. Unlike every opt-in flag above,
   * this one is passed UNCONDITIONALLY for every scratch daemon (Implementation Notes >
   * E2E harness — "so the guarantee is structural, not incidental"): omitting the option
   * passes an explicit empty string, which the daemon's own Config treats as "construct
   * no update manager at all" (the `IssueAPIURL` shape) — never the real
   * `github.com/Zalaras/muster` host, and never silently inherited from the daemon's own
   * default. Point it at a `FakeReleaseServer` (helpers/releases.ts) base URL to exercise
   * checking/apply at all.
   */
  updateBaseURL?: string;
  /**
   * Test seam: `-update-check-interval` duration string (e.g. `"1s"` for
   * a fast-tick fixture). Omit to leave the daemon's own 24h default — most tests only
   * need the immediate on-listen check, not a second timer-driven tick.
   */
  updateCheckInterval?: string;
  /**
   * Test seam: `-update-public-key-file` path — every test's daemon
   * verifies against a `FakeReleaseServer`'s own generated minisign keypair
   * (`writePublicKey`), never the real committed `internal/selfupdate/minisign.pub`
   * (the production key). Omit to leave the daemon's own embedded key (irrelevant when
   * `updateBaseURL` is also omitted/empty, since no manager is constructed at all).
   */
  updatePublicKeyFile?: string;
  /**
   * Test seam: run this executable instead of the module-relative
   * `bin/musterd` every other caller resolves — unlike `musterdBinOverride` (harness-
   * self-test-only), this is the general-purpose seam a spec uses
   * to run a `buildVersionedMusterd`/`stageBinary` fixture (a real, differently-versioned,
   * installer/homebrew/unmanaged-classified binary) as the scratch daemon's own process.
   * Takes precedence over `musterdBinOverride` when both are somehow given. Omit to keep
   * every other spec's resolution unchanged.
   */
  binary?: string;
  /**
   * Test seam: extra environment variables merged over `process.env` for
   * this run's spawn (e.g. `HOMEBREW_PREFIX`, simulating what `brew shellenv` exports) —
   * merged UNDER the version-claude-interface stub-version overrides below, so those two
   * env vars always win if a caller's `env` collides with them (it shouldn't in practice:
   * different features, different keys). Omit to leave every other spec's env inheritance
   * unchanged (`undefined` env, i.e. plain `process.env`, unless a stub-version override
   * also applies).
   */
  env?: Record<string, string>;
}

async function freePort(): Promise<number> {
  return await new Promise((resolvePort, reject) => {
    const srv = createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const address = srv.address();
      if (address && typeof address === "object") {
        const { port } = address;
        srv.close(() => resolvePort(port));
      } else {
        srv.close(() => reject(new Error("could not allocate a free port")));
      }
    });
  });
}

const firstRuns = new Map<string, Promise<void>>();
const FIRST_RUN_TIMEOUT_MS = 20_000;

/**
 * Runs `bin -version` once per path, before any daemon from it is timed. macOS checks each
 * never-run file before its first exec, one file at a time (measured 2026-12-12: ~1 s
 * each; 16 fresh copies started together waited up to 15.9 s, with no output), so a fresh
 * build or copy could otherwise spend waitForHealthy's 10 s in that queue. Bounded, and
 * the run killed at the bound, so a binary that ignores `-version` cannot hang the
 * harness. A failure is not cached and not raised: the spawn that follows reports it.
 */
function firstRunDone(bin: string): Promise<void> {
  let done = firstRuns.get(bin);
  if (!done) {
    done = execFileAsync(bin, ["-version"], { timeout: FIRST_RUN_TIMEOUT_MS }).then(
      () => undefined,
      () => {
        firstRuns.delete(bin);
      },
    );
    firstRuns.set(bin, done);
  }
  return done;
}

/**
 * Gives `bin/musterd` a second name at `dest`, in a dir with no checkout beside it — the
 * embedded fixture must prove the binary serves its own dashboard away from the checkout.
 * A hard link, not a copy, so each start does not queue a new file for macOS's first-exec
 * check (see firstRunDone): a link is the same file as musterdBin, checked once per build.
 * Copy only when linking fails (a tmpdir on another volume).
 */
async function placeEmbeddedBinary(dest: string): Promise<void> {
  try {
    await link(musterdBin, dest);
  } catch {
    await copyFile(musterdBin, dest);
    await chmod(dest, 0o755);
  }
}

async function waitForHealthy(baseURL: string, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastErr: unknown;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseURL}/healthz`);
      if (res.ok) return;
    } catch (err) {
      lastErr = err;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`scratch musterd never became healthy at ${baseURL}: ${String(lastErr)}`);
}

async function readTokens(dataDir: string): Promise<TokensFile> {
  const raw = await readFile(join(dataDir, "tokens.json"), "utf-8");
  return JSON.parse(raw) as TokensFile;
}

/** A per-run scratch `musterd`: its own port, data dir, tmux socket and process. */
export class ScratchDaemon {
  readonly port: number;
  readonly baseURL: string;
  readonly dataDir: string;
  readonly dbPath: string;
  /**
   * Dedicated tmux socket *path* for this run only — never `-L muster`. Living inside
   * `dataDir` means `teardown()`'s `rm` cleans up the socket file too; every `tmux`
   * invocation below uses `-S`, never `-L`.
   */
  readonly tmuxSocket: string;
  /** Absolute path to the stub `claude` binary this run's launches will invoke. */
  readonly claudeBinPath: string;
  /**
   * Per-run folder-browser root (`-browse-root`): the modal's Browse… flow starts and
   * stops here, so browse tests never create anything under the real `$HOME`.
   */
  readonly browseRoot: string;
  /**
   * Per-run scratch stand-in for Claude Code's
   * own `~/.claude/projects` (`-claude-projects-dir`), passed unconditionally for every
   * scratch daemon — same discipline as `usageTokenPath`/`claudeConfigPath` — so
   * `GET /api/past-sessions` can never read the real developer's transcripts.
   * `writeTranscript()` is the only writer.
   */
  readonly claudeProjectsDir: string;
  /**
   * Always a scratch path inside `dataDir`, passed
   * unconditionally via `-usage-token-file` for every scratch daemon — regardless of
   * whether a given test cares about the usage-model feature — so no E2E run, in this
   * file or any other, can ever fall through to the real macOS Keychain.
   */
  readonly usageTokenPath: string;
  /**
   * Absolute path this run hard-links (or, across volumes, copies) `bin/musterd` to
   * inside `dataDir`, used only when `serveEmbedded` is true. Living inside `dataDir`
   * means `teardown()`'s `rm` cleans it up like everything else this run creates.
   */
  readonly embeddedBinPath: string;
  /**
   * Always a scratch path inside `dataDir`, passed
   * unconditionally via `-issue-token-file` for every scratch daemon — mirroring
   * `usageTokenPath`'s discipline — so no E2E run can ever fall through to a real `gh`
   * invocation.
   */
  readonly issueTokenPath: string;
  /**
   * This run's `-issue-api-url` value — either the caller's
   * `FakeGitHubAPI` base URL or this run's own deny stub (`startIssueDenyStub`). Always
   * set, always passed, never the real GitHub API host.
   */
  readonly issueApiURL: string;
  /**
   * Always a scratch path inside `dataDir`,
   * passed unconditionally via `-claude-config-file` for every scratch daemon —
   * mirroring `usageTokenPath`'s discipline — so no E2E run can ever read the real
   * Claude Code config file. Written to at construction time only when the caller
   * supplies `claudeConfigContent`; otherwise the path simply doesn't exist (the
   * "missing config file" fixture, edge case 1). `writeClaudeConfig()` overwrites it
   * mid-test for the poller-flip fixtures.
   */
  readonly claudeConfigPath: string;
  /** The `-open-cmd` recording script inside `dataDir`: appends its argv, joined by a
   * space, as one line to `<dataDir>/open-record.txt` and opens nothing. */
  readonly openCmdPath: string;
  /** The deny stub server started for this run when no `issueApiURL` option was given,
   * or `null` when the caller supplied its own (nothing here to close). Closed in
   * `teardown()`. */
  private denyStubServer: HttpServer | null = null;
  /** True iff this run spawns the copied binary from
   * `embeddedBinPath` with `cwd` = `dataDir` and no `-web-dist` flag at all — the
   * embedded-serving fixture — rather than the shared `musterdBin` with `-web-dist
   * webDist` every other spec uses. */
  private readonly serveEmbedded: boolean;
  uiToken = "";
  ingestToken = "";
  dashboardUrl = "";
  private proc: ChildProcess | null = null;
  /** Tail of the current process's stdout+stderr, kept for crash diagnostics and for
   * the "token never appears in a log line" grep. */
  private output = "";
  /** `tmuxPaneId`'s memo, keyed by tmux target — cleared on
   * `restart()` since a respawned daemon's panes are re-created (a memoised pre-restart
   * pane id would be stale). */
  private readonly paneIdMemo: Map<string, string> = new Map();
  /** `-on-exit` policy this run's process is (re)spawned with — set once at construction
   * and reused by every `restart()`. `undefined` omits the flag
   * entirely, exercising the daemon's own default (`ask`). */
  private readonly onExit: OnExitPolicy | undefined;
  /** `-usage-poll` value for this run, or `undefined` to omit the flag. */
  private readonly usagePoll: string | undefined;
  /** `-repo-poll` value for this run, or `undefined` to omit the flag. */
  private readonly repoPoll: string | undefined;
  /** `-usage-api-url` value for this run, or `undefined` to omit the flag. */
  private readonly usageApiURL: string | undefined;
  /** `-claude-theme-poll` value for this run, or `undefined` to omit the flag — the
   * daemon's own 10s default. */
  private readonly claudeThemePoll: string | undefined;
  /** The binary this run's non-embedded spawns
   * invoke — `opts.musterdBinOverride` if the caller passed one, else the module's own
   * `musterdBin` constant. Resolved once at construction, mirroring every other per-run
   * option field here. */
  private readonly resolvedMusterdBin: string;
  /** This run's `MUSTER_E2E_STUB_VERSION` value,
   * or `undefined` to leave the stub answering `STUB_CLAUDE_VERSION`. */
  private stubClaudeVersion: string | undefined;
  /** True iff this run's stub answers
   * `--version` with a failure instead of a version string. */
  private readonly stubClaudeVersionFails: boolean;
  /** Seconds this run's stub holds its `--version` reply, or
   * `undefined` for an immediate answer. */
  private readonly stubClaudeVersionDelaySeconds: number | undefined;
  /** Milliseconds from this run's spawn until `/healthz` first answered (set by
   * `spawnAndWait`, re-set by `restart()`). Measures the daemon
   * becoming reachable, not the harness's own setup around it. */
  startupMs = 0;
  /** Exact model names this run's stub answers as
   * unrecognised from its `--bare` branch (`MUSTER_E2E_STUB_UNRECOGNIZED_MODELS`). */
  private readonly stubUnrecognizedModels: string[];
  /** `-update-base-url` value, always passed (never omitted) — `""` by
   * default, structurally guaranteeing no scratch daemon ever reaches a real host. */
  private readonly updateBaseURL: string;
  /** `-update-check-interval` value, or `undefined` to omit the flag
   * (the daemon's own 24h default). */
  private readonly updateCheckInterval: string | undefined;
  /** `-update-public-key-file` value, or `undefined` to omit the flag
   * (the daemon's own embedded production key). */
  private readonly updatePublicKeyFile: string | undefined;
  /** Extra environment variables merged over `process.env` for this
   * run's spawn, or `undefined` for no override beyond the stub-version env below. */
  private readonly extraEnv: Record<string, string> | undefined;

  /** The auth cookie this daemon sets and reads, named by its port (kb:adr/connection-auth-cookie-named-by-port). */
  get authCookieName(): string {
    return `muster_auth_${this.port}`;
  }

  private constructor(
    port: number,
    dataDir: string,
    claudeBinPath: string,
    issueApiURL: string,
    resolvedMusterdBin: string,
    onExit?: OnExitPolicy,
    usagePoll?: string,
    usageApiURL?: string,
    serveEmbedded = false,
    claudeThemePoll?: string,
    stubClaudeVersion?: string,
    stubClaudeVersionFails = false,
    updateBaseURL = "",
    updateCheckInterval?: string,
    updatePublicKeyFile?: string,
    extraEnv?: Record<string, string>,
    stubUnrecognizedModels: string[] = [],
    repoPoll?: string,
    stubClaudeVersionDelaySeconds?: number,
  ) {
    this.port = port;
    this.baseURL = `http://127.0.0.1:${port}`;
    this.dataDir = dataDir;
    this.dbPath = join(dataDir, "muster.db");
    // A path (contains "/"), not a bare name — exercises the daemon's own
    // `-S` vs `-L` branch and keeps the socket file inside the scratch dir teardown()
    // already deletes.
    this.tmuxSocket = join(dataDir, "tmux.sock");
    this.claudeBinPath = claudeBinPath; // the run-shared stub, see ensureSharedStubClaude
    this.browseRoot = join(dataDir, "browse-root");
    this.claudeProjectsDir = join(dataDir, "claude-projects");
    this.usageTokenPath = join(dataDir, "usage-token.json");
    this.issueTokenPath = join(dataDir, "issue-token.txt");
    this.issueApiURL = issueApiURL;
    this.embeddedBinPath = join(dataDir, "musterd");
    this.claudeConfigPath = join(dataDir, "claude-config.json");
    this.openCmdPath = join(dataDir, "open-cmd.sh");
    this.onExit = onExit;
    this.usagePoll = usagePoll;
    this.usageApiURL = usageApiURL;
    this.serveEmbedded = serveEmbedded;
    this.claudeThemePoll = claudeThemePoll;
    this.resolvedMusterdBin = resolvedMusterdBin;
    this.stubClaudeVersion = stubClaudeVersion;
    this.stubClaudeVersionFails = stubClaudeVersionFails;
    this.updateBaseURL = updateBaseURL;
    this.updateCheckInterval = updateCheckInterval;
    this.updatePublicKeyFile = updatePublicKeyFile;
    this.extraEnv = extraEnv;
    this.stubUnrecognizedModels = stubUnrecognizedModels;
    this.repoPoll = repoPoll;
    this.stubClaudeVersionDelaySeconds = stubClaudeVersionDelaySeconds;
  }

  static async start(opts: ScratchDaemonOptions = {}): Promise<ScratchDaemon> {
    const port = await freePort();
    // The prefix contains a literal space so every scratch daemon's data dir exercises the
    // production path shape — the default macOS data dir
    // (`~/Library/Application Support/Muster`) contains a space, which the shell quoting
    // of the two command hooks must survive. Do not "fix" a spec that breaks on the space
    // — that's the harness doing its job; report it instead.
    const dataDir = await mkdtemp(join(tmpdir(), `muster e2e-${scratchOwner}-`));
    // Resolve the deny stub BEFORE constructing, since the
    // constructor wants a concrete `issueApiURL` string, never `undefined`.
    let denyStubServer: HttpServer | null = null;
    let daemon: ScratchDaemon | undefined;
    try {
      let issueApiURL = opts.issueApiURL;
      if (issueApiURL === undefined) {
        const stub = await startIssueDenyStub();
        denyStubServer = stub.server;
        issueApiURL = stub.url;
      }
      daemon = new ScratchDaemon(
        port,
        dataDir,
        await ensureSharedStubClaude(),
        issueApiURL,
        // `binary` takes precedence — the general-purpose seam — over
        // `musterdBinOverride` (harness-self-test-only), which in turn beats the shared
        // `musterdBin` default.
        opts.binary ?? opts.musterdBinOverride ?? musterdBin,
        opts.onExit,
        opts.usagePoll,
        opts.usageApiURL,
        opts.serveEmbedded,
        opts.claudeThemePoll,
        opts.stubClaudeVersion,
        opts.stubClaudeVersionFails,
        opts.updateBaseURL ?? "",
        opts.updateCheckInterval,
        opts.updatePublicKeyFile,
        opts.env,
        opts.stubUnrecognizedModels ?? [],
        opts.repoPoll,
        opts.stubClaudeVersionDelaySeconds,
      );
      daemon.denyStubServer = denyStubServer;
      await mkdir(daemon.browseRoot, { recursive: true });
      await mkdir(daemon.claudeProjectsDir, { recursive: true });
      await writeOpenRecorder(daemon);
      if (daemon.serveEmbedded) {
        await placeEmbeddedBinary(daemon.embeddedBinPath);
      }
      if (opts.usageTokenContent !== undefined) {
        await writeFile(daemon.usageTokenPath, opts.usageTokenContent, "utf-8");
      }
      if (opts.issueTokenContent !== undefined) {
        await writeFile(daemon.issueTokenPath, opts.issueTokenContent, "utf-8");
      }
      if (opts.claudeConfigContent !== undefined) {
        await writeFile(daemon.claudeConfigPath, opts.claudeConfigContent, "utf-8");
      }
      await daemon.spawnAndWait();
      return daemon;
    } catch (err) {
      // A failed start() must leave nothing behind (spawned process
      // signalled + reaped, private tmux server killed, the deny-stub listener closed,
      // the tmpdir removed) but must never replace the original diagnostic — the
      // unhealthy-daemon message plus captured musterd output — with a teardown error
      // (edge cases 5/6/7). `daemon.teardown()` already tolerates every partially- or
      // fully-constructed shape (kill() no-ops on a dead/never-spawned proc, the tmux
      // kill-server catches "no such socket", rm is force:true), so route through it
      // whenever a daemon object exists; when construction itself failed before the
      // object did (e.g. ensureSharedStubClaude()'s write/rename), clean up the two
      // pieces that can exist without one.
      if (daemon) {
        await daemon.teardown().catch(() => {
          // A teardown failure must not shadow the original rejection below.
        });
      } else {
        if (denyStubServer) {
          const server = denyStubServer;
          await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
        }
        await rm(dataDir, { recursive: true, force: true }).catch(() => {});
      }
      throw err;
    }
  }

  /** Tail of this run's captured stdout+stderr (grepped
   * for the fake usage token to prove it never appears in a log line). */
  get log(): string {
    return this.output;
  }

  /** Assembles musterd's argv for this scratch daemon: the unconditional isolation flags
   * every run gets, then the per-run opt-in seams. Split out of `spawnAndWait` so the
   * flag list reads as one thing and the spawn/await logic as another. */
  private buildArgs(): string[] {
    const args = [
      "-port",
      String(this.port),
      "-data-dir",
      this.dataDir,
      "-claude-bin",
      this.claudeBinPath,
      "-tmux-socket",
      this.tmuxSocket,
      "-browse-root",
      this.browseRoot,
      // Unconditional on every scratch daemon so no
      // E2E run — this file or any other — can ever fall through to the real Keychain.
      "-usage-token-file",
      this.usageTokenPath,
      // All three issue-capture flags are unconditional on
      // every scratch daemon — same discipline as `-usage-token-file` above — so no run
      // can reach the real GitHub API host or execute `gh`.
      "-issue-api-url",
      this.issueApiURL,
      "-issue-token-file",
      this.issueTokenPath,
      "-issue-repo",
      ISSUE_REPO_FIXTURE,
      // Unconditional on every scratch daemon —
      // same discipline as `-usage-token-file` above — so no E2E run can ever read the
      // real Claude Code global config file, regardless of whether a given test cares
      // about the theme feature.
      "-claude-config-file",
      this.claudeConfigPath,
      // Unconditional on every scratch daemon —
      // same discipline as `-claude-config-file` above — so no E2E run can ever read the
      // real developer's `~/.claude/projects` transcripts.
      "-claude-projects-dir",
      this.claudeProjectsDir,
      // Unconditional on every scratch daemon: the recording script appends its argv as
      // one line to `open-record.txt` in the data dir, so no E2E run can open a real
      // Finder window or app (helpers/terminal-links.ts reads that record).
      "-open-cmd",
      this.openCmdPath,
      // Unconditional on every scratch daemon (Implementation Notes >
      // E2E harness) — `""` by default, which the daemon treats as "construct no update
      // manager at all" (never the real github.com/Zalaras/muster host, and never the
      // daemon's own default). A test that wants real checking/apply passes a
      // `FakeReleaseServer` base URL instead.
      "-update-base-url",
      this.updateBaseURL,
      // Defence in depth over the terminal condition
      // (stdio "ignore" below already makes fd 0 /dev/null, which is not a terminal) — no
      // scratch daemon this harness spawns may ever auto-open a real browser.
      "-open=false",
    ];
    // The embedded-serving fixture omits -web-dist
    // ENTIRELY (not an empty-string flag) so the daemon falls through to its
    // go:embed default; every other run keeps passing the disk override exactly as
    // before.
    if (!this.serveEmbedded) {
      args.push("-web-dist", webDist);
    }
    // Omit the flag entirely to exercise the daemon's own
    // default (`ask`) rather than hardcoding the string here.
    if (this.onExit !== undefined) {
      args.push("-on-exit", this.onExit);
    }
    // Both test seams are opt-in per run.
    if (this.usagePoll !== undefined) {
      args.push("-usage-poll", this.usagePoll);
    }
    if (this.usageApiURL !== undefined) {
      args.push("-usage-api-url", this.usageApiURL);
    }
    if (this.repoPoll !== undefined) {
      args.push("-repo-poll", this.repoPoll);
    }
    // Opt-in per run, mirroring -usage-poll — omit to
    // leave the daemon's own 10s default.
    if (this.claudeThemePoll !== undefined) {
      args.push("-claude-theme-poll", this.claudeThemePoll);
    }
    // Both opt-in per run, mirroring -usage-poll/-claude-theme-poll —
    // omit to leave the daemon's own defaults (24h interval, embedded production key —
    // the latter irrelevant whenever -update-base-url is empty, since no manager is
    // constructed at all).
    if (this.updateCheckInterval !== undefined) {
      args.push("-update-check-interval", this.updateCheckInterval);
    }
    if (this.updatePublicKeyFile !== undefined) {
      args.push("-update-public-key-file", this.updatePublicKeyFile);
    }
    // The shared stub file's bytes never change
    // (ensureSharedStubClaude keys it by content hash), so the two `--version` knobs
    // travel as environment variables set only on THIS run's spawn. Auto-update adds
    // `extraEnv` (e.g. HOMEBREW_PREFIX) to the same override, merged in first so the
    // stub-version keys always win on a collision (they shouldn't collide in practice —
    // different features, different keys). Every other scratch daemon spawns with no
    // `env` override at all, inheriting `process.env` exactly as before this plan.
    return args;
  }

  /**
   * The spawn environment (e2e-specs validate-mode repair):
   * `npx` unconditionally injects `EDITOR=vi` into a child process's environment when the
   * invoking shell has none set — confirmed with `npx -y node -e
   * "console.log(process.env.EDITOR)"` printing `vi` in a shell where a direct `node -e`
   * prints `undefined`, and independently confirmed inside a scratch daemon's own spawned
   * shell pane (`bindkey -lL main` reporting `bindkey -A viins main`). Every scratch
   * daemon's shell surface runs `$SHELL -i` with no extra env
   * (`kb:adr/surfaces-shell-pane-carries-no-session-env`), inheriting whatever `spawn()`
   * is given here — so this run's own suite invocation (`npm run e2e` / `npx playwright
   * test`) was silently forcing every shell surface's zsh into vi keymap instead of the
   * plan's spike-measured emacs default, unrelated to anything the client sends. Pinned
   * empty unconditionally, mirroring this file's existing "no E2E run can ever fall
   * through to X" discipline for the usage/issue/theme-config ambient-state seams above —
   * this can no longer be `undefined`.
   */
  private buildEnv(): NodeJS.ProcessEnv {
    return {
      ...process.env,
      EDITOR: "",
      VISUAL: "",
      ...(this.extraEnv ?? {}),
      ...(this.stubClaudeVersion !== undefined
        ? { MUSTER_E2E_STUB_VERSION: this.stubClaudeVersion }
        : {}),
      ...(this.stubClaudeVersionFails ? { MUSTER_E2E_STUB_VERSION_FAIL: "1" } : {}),
      ...(this.stubClaudeVersionDelaySeconds !== undefined
        ? { MUSTER_E2E_STUB_VERSION_DELAY_SECONDS: String(this.stubClaudeVersionDelaySeconds) }
        : {}),
      ...(this.stubUnrecognizedModels.length > 0
        ? { MUSTER_E2E_STUB_UNRECOGNIZED_MODELS: this.stubUnrecognizedModels.join(" ") }
        : {}),
    };
  }

  private async spawnAndWait(): Promise<void> {
    this.output = "";
    const args = this.buildArgs();
    const env = this.buildEnv();
    const spawnedAt = Date.now();
    const bin = this.serveEmbedded ? this.embeddedBinPath : this.resolvedMusterdBin;
    await firstRunDone(bin);
    const proc = spawn(bin, args, {
      // The embedded fixture runs from the scratch data dir
      // itself (an OS tmpdir containing no web/ or internal/ tree) rather than the repo
      // root every other run inherits as its cwd — proving the binary doesn't need a
      // checkout nearby to find its dashboard.
      cwd: this.serveEmbedded ? this.dataDir : undefined,
      // stdin "ignore" (= /dev/null) is never a *terminal* (it is a character device,
      // it just isn't a tty), so every scratch daemon this harness spawns is a non-TTY
      // process by construction — the "ask behaves as leave under non-TTY stdin"
      // path, not the interactive prompt (which E2E cannot drive: the daemon-side
      // `-on-exit=ask` TTY-prompt path is a Go test's job).
      stdio: ["ignore", "pipe", "pipe"],
      env,
    });
    // Drain stdio: an unread pipe discards a crashed daemon's diagnostics and can stall
    // a chatty process once the pipe buffer fills. Keep only a bounded tail.
    for (const stream of [proc.stdout, proc.stderr]) {
      stream?.setEncoding("utf-8");
      stream?.on("data", (chunk: string) => {
        this.output = (this.output + chunk).slice(-16_384);
      });
    }
    proc.on("exit", (code, signal) => {
      // kill() nulls this.proc before signalling, so this only fires for crashes.
      if (this.proc === proc) {
        console.error(
          `scratch musterd exited unexpectedly (code ${String(code)}, signal ${String(signal)}); last output:\n${this.output}`,
        );
      }
    });
    this.proc = proc;
    try {
      await waitForHealthy(this.baseURL);
      this.startupMs = Date.now() - spawnedAt;
    } catch (err) {
      throw new Error(`${String(err)}\nscratch musterd output:\n${this.output}`);
    }
    const tokens = await readTokens(this.dataDir);
    this.uiToken = tokens.uiToken;
    this.ingestToken = tokens.ingestToken;
    this.dashboardUrl = tokens.dashboardUrl;
  }

  /** Builds an ingest URL for the given endpoint, using this run's real ingest token. */
  ingestURL(kind: "hook" | "status"): string {
    return `${this.baseURL}/ingest/${this.ingestToken}/${kind}`;
  }

  /** Sends SIGTERM (the graceful path) and waits for exit, escalating after 5s. */
  async kill(): Promise<void> {
    const proc = this.proc;
    this.proc = null;
    if (!proc || proc.exitCode !== null) return;
    await new Promise<void>((resolveExit) => {
      // This escalation firing means the daemon did not
      // shut down gracefully within 5s of SIGTERM — surface it instead of silently
      // force-killing, so a regression (e.g. back into the -on-exit=ask prompt this plan
      // fixed) is visible in the suite's own output rather than masked.
      const timer = setTimeout(() => {
        console.warn(
          `scratch musterd did not exit within 5s of SIGTERM; escalating to SIGKILL. last output:\n${this.output}`,
        );
        proc.kill("SIGKILL");
      }, 5_000);
      proc.once("exit", () => {
        clearTimeout(timer);
        resolveExit();
      });
      proc.kill("SIGTERM");
    });
  }

  /** Kills then respawns on the SAME port and data dir (tokens/db must survive). */
  async restart(): Promise<void> {
    await this.kill();
    this.paneIdMemo.clear();
    await this.spawnAndWait();
  }

  /**
   * Restarts on the same port and data dir with the stub `claude` answering `version` to
   * `--version` from then on — the installed Claude Code changing while the daemon is down.
   * Later `restart()` calls keep the new answer.
   */
  async restartWithStubVersion(version: string): Promise<void> {
    this.stubClaudeVersion = version;
    await this.restart();
  }

  /**
   * Overwrites the scratch `-claude-config-file`
   * mid-test — the fixture behind the "Claude Code's theme changes while polling"
   * scenarios and the torn-write retry. The poller's own ticker (or its
   * immediate on-Start tick, for a write before the daemon starts) picks up the new
   * content; this method only performs the write and deliberately does not wait for any
   * resulting broadcast or DOM change — synchronizing on that is the caller's job.
   */
  async writeClaudeConfig(content: string): Promise<void> {
    await writeFile(this.claudeConfigPath, content, "utf-8");
  }

  /**
   * Writes one fixture Claude Code transcript
   * (`<encoded-dir>/<claudeSessionId>.jsonl`) into this run's scratch `claudeProjectsDir`,
   * for `GET /api/past-sessions` to read. The folder name is `directory`'s resolved
   * (symlinks followed) path with every character outside `[A-Za-z0-9-]` replaced by `-`
   * (kb:fact/transcript-dir-encoding) — the long-name-plus-hash case is daemon-unit-tested
   * (not reproduced here). Line shapes are the session-naming lines
   * kb:fact/transcript-session-lines measured — `type`, `sessionId` and the field each
   * type names; every line also carries `cwd` (kb:fact/transcript-dir-encoding's "every
   * user, assistant and attachment line carries the real cwd"), which is the only field
   * `PastSessions` needs to tell two directories sharing one encoded folder apart. The
   * `user`/`assistant` lines below carry nothing beyond what is measured (`type`,
   * `sessionId`, `cwd`, and — assistant only — `entrypoint` and `message.model`); their
   * fuller real shape is unmeasured, so nothing else is guessed here
   * (docs/conventions.md's "never invent a wire shape"). Options are all omittable: a
   * caller wanting the "no title" or "no permission-mode line" fixture (edge cases 3 and
   * 16) simply leaves the corresponding option out, matching how a real stub/quit-before-
   * turn transcript never writes that line at all.
   */
  async writeTranscript(
    directory: string,
    claudeSessionId: string,
    opts: TranscriptFixtureOpts = {},
  ): Promise<void> {
    const resolvedDir = await realpath(directory);
    const folder = resolvedDir.replace(/[^A-Za-z0-9-]/g, "-");
    const dir = join(this.claudeProjectsDir, folder);
    await mkdir(dir, { recursive: true });
    const lines: Record<string, unknown>[] = [
      { type: "user", sessionId: claudeSessionId, cwd: resolvedDir },
    ];
    if (opts.assistantEfforts !== undefined) {
      for (const effort of opts.assistantEfforts) {
        lines.push({
          type: "assistant",
          sessionId: claudeSessionId,
          cwd: resolvedDir,
          entrypoint: "cli",
          message: opts.model !== undefined ? { model: opts.model } : {},
          ...(effort !== null ? { effort } : {}),
        });
      }
    } else if (opts.model !== undefined) {
      lines.push({
        type: "assistant",
        sessionId: claudeSessionId,
        cwd: resolvedDir,
        entrypoint: "cli",
        message: { model: opts.model },
      });
    }
    if (opts.title !== undefined) {
      lines.push({ type: "ai-title", sessionId: claudeSessionId, aiTitle: opts.title });
    }
    if (opts.customTitle !== undefined) {
      lines.push({
        type: "custom-title",
        sessionId: claudeSessionId,
        customTitle: opts.customTitle,
      });
    }
    if (opts.lastPrompt !== undefined) {
      lines.push({
        type: "last-prompt",
        sessionId: claudeSessionId,
        lastPrompt: opts.lastPrompt,
        leafUuid: "leaf-1",
      });
    }
    if (opts.permissionMode !== undefined) {
      lines.push({
        type: "permission-mode",
        sessionId: claudeSessionId,
        permissionMode: opts.permissionMode,
      });
    }
    const path = join(dir, `${claudeSessionId}.jsonl`);
    await writeFile(path, `${lines.map((line) => JSON.stringify(line)).join("\n")}\n`, "utf-8");
    // GET /api/past-sessions orders by the file's mtime (lastActiveAt) — an explicit
    // mtime lets a test build several fixtures with a deterministic newest-first order
    // with no wall-clock wait between writes (docs/conventions.md's no-sleep rule).
    if (opts.mtime !== undefined) {
      await utimes(path, opts.mtime, opts.mtime);
    }
  }

  /**
   * Removes one fixture transcript written by `writeTranscript()` — edge case 7's "a
   * transcript deleted between list and POST" fixture: the row was listed
   * successfully, then the file vanishes before the resume POST runs. `force: true`
   * mirrors `teardown()`'s own tolerance of an already-gone path.
   */
  async deleteTranscript(directory: string, claudeSessionId: string): Promise<void> {
    const resolvedDir = await realpath(directory);
    const folder = resolvedDir.replace(/[^A-Za-z0-9-]/g, "-");
    await rm(join(this.claudeProjectsDir, folder, `${claudeSessionId}.jsonl`), { force: true });
  }

  /** Kills the process, kills this run's private tmux server, closes this run's own
   * issue-capture deny stub (if started), removes the temp data dir. */
  async teardown(): Promise<void> {
    await this.kill();
    try {
      await execFileAsync("tmux", ["-S", this.tmuxSocket, "kill-server"]);
    } catch {
      // No server was ever started on this socket (no session launched) — fine.
    }
    if (this.denyStubServer) {
      const server = this.denyStubServer;
      this.denyStubServer = null;
      await new Promise<void>((resolvePromise) => server.close(() => resolvePromise()));
    }
    await rm(this.dataDir, { recursive: true, force: true });
  }

  /** Kills one tmux window by its recorded `tmuxTarget` (the explicit-death control). */
  async killTmuxWindow(tmuxTarget: string): Promise<void> {
    await execFileAsync("tmux", ["-S", this.tmuxSocket, "kill-window", "-t", tmuxTarget]);
  }

  /**
   * Oracle: every tmux session name live on this run's socket
   * (`tmux ls -F '#{session_name}'`), used to assert reconcile never adopts a row for a
   * `muster-*` pane it doesn't already know, and to confirm `-on-exit=kill`/End actually
   * removed a named session. Returns `[]` if the tmux server on this socket hasn't
   * started yet, rather than throwing (mirrors `totalAttachedClients`).
   */
  async tmuxSessions(): Promise<string[]> {
    try {
      const { stdout } = await execFileAsync("tmux", [
        "-S",
        this.tmuxSocket,
        "list-sessions",
        "-F",
        "#{session_name}",
      ]);
      return stdout
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
    } catch {
      return [];
    }
  }

  /**
   * Fixture for "unknown panes are reported, never adopted": creates
   * a tmux session on this run's socket that the daemon never launched — the exact shape
   * reconcile must log-and-skip. Named by the caller so tests can use a `muster-<n>` name
   * with no corresponding row.
   */
  async createForeignTmuxSession(name: string): Promise<void> {
    await execFileAsync("tmux", ["-S", this.tmuxSocket, "new-session", "-d", "-s", name]);
  }

  /**
   * Resume-argv oracle: `#{pane_start_command}` reports the shell
   * command line tmux actually started the pane with, so a resumed session's pane can be
   * proven to carry `--resume <claudeSessionId>` without ever launching a real `claude`
   * (the harness's stub binary receives the same argv either way). Thin wrapper over
   * `tmuxDisplay` for call-site clarity at the plan's named seam.
   */
  async paneStartCommand(target: string): Promise<string> {
    return await this.tmuxDisplay(target, "#{pane_start_command}");
  }

  /**
   * The real `%<n>` pane id tmux assigned a launched
   * session's window (`tmux list-panes -F '#{pane_id}'`), for the envelope's `tmuxPane`
   * field — corroboration (`kb:adr/ingest-envelope-pane-must-corroborate`) checks this
   * against the session's stored pane, so a fixture's hardcoded default can no longer
   * stand in for it. Memoised per target for this run's life; `restart()` clears the
   * memo since a respawned daemon's tmux server re-creates every pane.
   */
  async tmuxPaneId(tmuxTarget: string): Promise<string> {
    const cached = this.paneIdMemo.get(tmuxTarget);
    if (cached !== undefined) return cached;
    const { stdout } = await execFileAsync("tmux", [
      "-S",
      this.tmuxSocket,
      "list-panes",
      "-t",
      tmuxTarget,
      "-F",
      "#{pane_id}",
    ]);
    const paneId = stdout.trim().split("\n")[0]?.trim();
    if (!paneId) throw new Error(`no pane id for tmux target ${tmuxTarget}`);
    this.paneIdMemo.set(tmuxTarget, paneId);
    return paneId;
  }

  /** True iff a pane still exists for the given `tmuxTarget` on this run's socket. */
  async tmuxPaneExists(tmuxTarget: string): Promise<boolean> {
    try {
      await execFileAsync("tmux", ["-S", this.tmuxSocket, "list-panes", "-t", tmuxTarget]);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Environment oracle: `tmux show-environment -t
   * <target> <NAME>` reports a pane/session's tmux-level environment — never a state
   * source (CLAUDE.md hard rule still applies: this reads what the daemon already set at
   * spawn time, it never drives anything). Returns the variable's value when present
   * (`NAME=value` on stdout), or `null` when the variable is absent entirely OR was
   * explicitly unset (tmux prints `-NAME` for that case) — the assertion only ever
   * needs "is MUSTER_SESSION set at all", so both absent shapes collapse to the same
   * `null`. Also returns `null` if the target itself doesn't exist, rather than throwing,
   * mirroring `tmuxPaneExists`'s "missing is a valid answer, not an error" convention.
   */
  async tmuxShowEnv(target: string, name: string): Promise<string | null> {
    try {
      const { stdout } = await execFileAsync("tmux", [
        "-S",
        this.tmuxSocket,
        "show-environment",
        "-t",
        target,
        name,
      ]);
      const trimmed = stdout.trim();
      if (trimmed.startsWith(`${name}=`)) return trimmed.slice(name.length + 1);
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Tmux geometry oracle: `display-message -p` evaluates
   * a tmux format string against `target` (a window or session, e.g. `#{window_width}` /
   * `#{window_height}`) and returns the trimmed result — never a state source (CLAUDE.md
   * hard rule: capture/attach are display + oracle only), used purely to observe geometry
   * the daemon already applied via `pty.Setsize` + `resize-window`.
   */
  async tmuxDisplay(target: string, format: string): Promise<string> {
    const { stdout } = await execFileAsync("tmux", [
      "-S",
      this.tmuxSocket,
      "display-message",
      "-p",
      "-t",
      target,
      format,
    ]);
    return stdout.trim();
  }

  /**
   * Daemon-side oracle: sums `#{session_attached}`
   * (each Muster session is its own tmux session under structural decision 1, so this is
   * an attach-client count per session, 0 or 1 under the one-live-client law) across every
   * tmux session on this run's socket. A browser-only `page.on('websocket')` count can't
   * see the server-side truth diverge from what the client believes — exactly the gap
   * behind Critical 4, where a client-initiated close leaked a PTY/attach client the
   * browser had already stopped counting. Returns 0 if the tmux server on this socket
   * hasn't started yet (no session launched), rather than throwing.
   */
  async totalAttachedClients(): Promise<number> {
    try {
      const { stdout } = await execFileAsync("tmux", [
        "-S",
        this.tmuxSocket,
        "list-sessions",
        "-F",
        "#{session_attached}",
      ]);
      return stdout
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
        .reduce((sum, line) => sum + Number(line), 0);
    } catch {
      return 0;
    }
  }
}

export async function startScratchDaemon(opts: ScratchDaemonOptions = {}): Promise<ScratchDaemon> {
  return await ScratchDaemon.start(opts);
}

/**
 * Reads the observed-versions record
 * (`internal/claudecode/observed_versions.txt`) directly off the repo checkout — never
 * through a running daemon, since a daemon reads its own embedded copy — and returns its
 * floor/ceiling the same way `Floor()`/`Verified()` derive them in
 * `internal/claudecode/version.go`: the semver min and max over every
 * `<major.minor.patch> <date> <note…>` row, ignoring `#` comments and blank lines. Rows
 * need not be sorted (plan Implementation Notes: "append-only"). Used by
 * claude-version.spec.ts so the verified-ceiling and above-the-ceiling fixtures track
 * whatever `go run ./tools/versions bump` has recorded, rather than a boundary
 * hardcoded into the spec.
 */
export async function observedVersionRange(): Promise<{ floor: string; verified: string }> {
  const recordPath = join(repoRoot, "internal", "claudecode", "observed_versions.txt");
  const raw = await readFile(recordPath, "utf-8");
  const versions = raw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"))
    .map((line) => line.split(/\s+/)[0])
    .filter((v): v is string => v !== undefined && v.length > 0);
  if (versions.length === 0) {
    throw new Error(`observedVersionRange(): no version rows found in ${recordPath}`);
  }
  const parseTriple = (v: string): [number, number, number] => {
    const m = /^(\d+)\.(\d+)\.(\d+)/.exec(v);
    if (!m) {
      throw new Error(
        `observedVersionRange(): unparseable version row ${JSON.stringify(v)} in ${recordPath}`,
      );
    }
    return [Number(m[1]), Number(m[2]), Number(m[3])];
  };
  const compare = (a: string, b: string): number => {
    const pa = parseTriple(a);
    const pb = parseTriple(b);
    // Literal tuple indices (not a variable) so noUncheckedIndexedAccess doesn't widen
    // these to `number | undefined` — a 3-element tuple indexed at 0/1/2 is always safe.
    if (pa[0] !== pb[0]) return pa[0] - pb[0];
    if (pa[1] !== pb[1]) return pa[1] - pb[1];
    return pa[2] - pb[2];
  };
  const sorted = [...versions].sort(compare);
  return { floor: sorted[0] as string, verified: sorted[sorted.length - 1] as string };
}

/** Per-version build cache — a warm relink is ~1-2s, and every test in
 * `update.spec.ts` that wants the "old" or "new" fixture binary asks for the same two
 * version strings repeatedly across the file. Keyed by the exact version string passed to
 * `buildVersionedMusterd`; a failed build evicts its own cache entry so a transient
 * failure doesn't poison every later call for that version within the run. */
const versionedMusterdCache = new Map<string, Promise<string>>();

/**
 * Builds a real `musterd` binary stamped with an exact release-shaped version string via
 * `-ldflags "-X main.version=<v>"` — the same mechanism the Makefile's own `build` target
 * uses, but pointed at an OS tmpdir rather than the repo's `bin/` (which every other
 * spec's daemon reads unmodified). This is the fixture that makes the dev-vs-release
 * classification, and the whole download/verify/apply pipeline, exercisable against a
 * genuinely different "old" and "new" binary rather than two copies of the same one.
 * `bin/musterd` itself stays `git describe`-stamped (a `dev` build, Implementation Notes >
 * E2E harness) — this never touches or rebuilds it.
 */
export async function buildVersionedMusterd(version: string): Promise<string> {
  const cached = versionedMusterdCache.get(version);
  if (cached) return cached;
  const build = (async () => {
    const dir = join(tmpdir(), "muster-e2e-versioned-musterd");
    await mkdir(dir, { recursive: true });
    const outPath = join(dir, `musterd-${version}`);
    await execFileAsync(
      "go",
      ["build", "-ldflags", `-X main.version=${version}`, "-o", outPath, "./cmd/musterd"],
      {
        cwd: repoRoot,
      },
    );
    return outPath;
  })().catch((err: unknown) => {
    versionedMusterdCache.delete(version);
    throw err;
  });
  versionedMusterdCache.set(version, build);
  return build;
}

/**
 * Copies `src` (0755) to `<dir>/musterd`, staging it as an
 * "installer"-classified binary — writable, no `.git` ancestor below `$HOME` — for tests
 * that don't care which specific classification they get. `dir` defaults to a fresh
 * `mkdtemp` OUTSIDE the repo (never inside the checkout, which itself has a `.git`
 * ancestor); a caller that wants a different classification (homebrew, unmanaged) passes
 * its own pre-built `dir` (e.g. a `$HOMEBREW_PREFIX/bin`, or a directory it then runs
 * `git init` in) instead of letting this create one.
 *
 * Returns `{ path, cleanup }` like `scratchDirectory()`: `cleanup` removes the directory
 * this call created (a no-op when the caller passed its own `dir` — that caller owns it).
 * Every staged copy is a ~30 MB `musterd`; before this returned a bare path, one full
 * `make e2e` left 12 orphaned `muster-e2e-staged-*` dirs behind (≈4 GB after a week).
 */
export interface StagedBinary {
  path: string;
  cleanup: () => Promise<void>;
}

export async function stageBinary(src: string, dir?: string): Promise<StagedBinary> {
  const owned = dir === undefined;
  const targetDir = dir ?? (await mkdtemp(join(tmpdir(), "muster-e2e-staged-")));
  const dest = join(targetDir, "musterd");
  await copyFile(src, dest);
  await chmod(dest, 0o755);
  return {
    path: dest,
    cleanup: async () => {
      if (owned) await rm(targetDir, { recursive: true, force: true });
    },
  };
}
