import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { chmod, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { buildVersionedMusterd, type StagedBinary, stageBinary } from "./helpers/daemon";
import { expect, settleFor, test } from "./helpers/fixtures";
import { archiveAssetName, FakeReleaseServer, goArch, type TamperKind } from "./helpers/releases";
import { renderedBody, readerStatusLine } from "./helpers/reader";
import { launchSession, scratchDirectory, sessionCard } from "./helpers/session";
import { createShellViaApi, shellTmuxTarget } from "./helpers/shell";
import { terminalRegion } from "./helpers/terminal";
import { openSettingsDialog, settingsButton, settingsCloseButton } from "./helpers/theme";
import {
  expectRemedyContained,
  openUpdateRestartConfirm,
  restartConfirmBody,
  restartConfirmButton,
  restartConfirmCancelButton,
  settingsBadgeDot,
  updateApplyButton,
  updateAvailableReadout,
  updateCheckButton,
  updateCheckToggle,
  updateRestartButton,
  updateRunningReadout,
  updateSection,
  updateStatusLine,
} from "./helpers/update";

// Self-update journeys. musterd is a GitHub Release binary with no update
// path today; the update feature adds a pref-gated daemon-side check against
// `helpers/releases.ts`'s FakeReleaseServer (never the real `github.com/Zalaras/muster`
// host), a minisign-verified swap of the daemon's own binary, and
// an in-place re-exec that must leave every Claude tmux session running.
//
// Every daemon here is `startDaemon` (never the plain `daemon` fixture), because every
// test needs its own FakeReleaseServer URL and minisign public-key-file path — exactly
// the "spawn options depend on a value computed inside the test" case
// `helpers/fixtures.ts` reserves `startDaemon` for. Two exceptions below take the plain
// `daemon` fixture instead, per `helpers/fixtures.ts`'s own decision rule, because
// neither involves a release check or apply: the throwing `sessionStorage` accessor
// case (asserts only that the dashboard boots and connects at all) and the
// protocol-mismatch-on-reconnect case (arms its restart record and rewrites the
// reconnect's `hello` directly over a routed `/ws`, never through a real download).
// `binary`/`env`/`updateBaseURL`/
// `updateCheckInterval`/`updatePublicKeyFile` are new `ScratchDaemonOptions` fields, and
// `buildVersionedMusterd`/`stageBinary` are new `helpers/daemon.ts` exports — all listed
// under the plan's own "Web Affected Files" (web-impl's, not e2e-specs'). Until web-impl
// lands them, this file's imports of the two functions do not resolve and
// `npx playwright test --list` fails at that import line — see `test-specs.md`'s
// handoff note; e2e-specs was directed not to add them to `daemon.ts` itself.
//
// No hook or status-line payload is synthesized anywhere in this file: the update feature adds no
// Claude Code ingest path (edge case 34), and every Claude session used as a
// fixture only needs to exist and stay alive in tmux, never to reach a
// particular ingest-driven state.
//
// The two properties of the one update state every render fixture holds (`install: dev`,
// `canCheck: false`) — Check now disabled on an empty base URL
// and the dev build's readout, missing Update buttons and hidden badge (the display
// half of the dev-build test) — are render tests in web/render/update.spec.ts since 2026-10-20
// (plans/_audit/relevel/launch-update.md). The dev-build test keeps its zero-`/latest`-requests half here.
// Every other update state is a real check or apply against the fake host, so it stays.

const OLD_VERSION = "0.1.0";
const NEW_VERSION = "0.2.0";
const NEW_TAG = `v${NEW_VERSION}`;

const execFileAsync = promisify(execFile);

async function sha256File(path: string): Promise<string> {
  return createHash("sha256")
    .update(await readFile(path))
    .digest("hex");
}

interface ReleaseServerFixture {
  fakeServer: FakeReleaseServer;
  pubKeyPath: string;
  cleanup: () => Promise<void>;
}

/** One `FakeReleaseServer` plus its own minisign public-key file on disk, ready to pass
 * as `-update-public-key-file` — every test's daemon uses ITS OWN generated keypair,
 * never the real committed `internal/selfupdate/minisign.pub` (the production key). */
async function startReleaseServer(): Promise<ReleaseServerFixture> {
  const fakeServer = await FakeReleaseServer.start();
  const dir = await mkdtemp(join(tmpdir(), "muster-e2e-update-pubkey-"));
  const pubKeyPath = join(dir, "minisign.pub");
  await fakeServer.writePublicKey(pubKeyPath);
  return {
    fakeServer,
    pubKeyPath,
    cleanup: async () => {
      await fakeServer.stop();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

/** Builds an "installer"-classified binary at `version` — `stageBinary`'s own fresh
 * `mkdtemp` outside the repo, no `.git` ancestor below `$HOME`, writable. */
async function stageInstaller(version: string): Promise<StagedBinary> {
  const binary = await buildVersionedMusterd(version);
  return await stageBinary(binary);
}

// One daemon, one newer release: the badge, the toggle, a plain Update and then Restart now
// are steps of one journey, each step titled with the test it used to be.
test("a newer release badges Settings, the toggle clears and rechecks it, Update swaps the binary without restarting, and Restart now finishes with no second download", async ({
  page,
  startDaemon,
}) => {
  const { fakeServer, pubKeyPath, cleanup } = await startReleaseServer();
  let staged: StagedBinary | undefined;
  try {
    const oldBinary = await buildVersionedMusterd(OLD_VERSION);
    staged = await stageBinary(oldBinary);
    const stagedPath = staged.path;
    const newBinary = await buildVersionedMusterd(NEW_VERSION);
    const { assetName } = await fakeServer.publish({ tag: NEW_TAG, binaryPath: newBinary });
    fakeServer.setLatest(NEW_TAG);
    const daemon = await startDaemon({
      binary: staged.path,
      updateBaseURL: fakeServer.baseURL,
      updatePublicKeyFile: pubKeyPath,
    });

    await page.goto(daemon.dashboardUrl);
    const dialog =
      await test.step("a strictly newer release badges Settings and shows Running/Available in the dialog (E1, INV-2)", async () => {
        await expect(settingsButton(page)).toHaveAttribute(
          "aria-label",
          "Settings, update available",
        );
        await expect(settingsButton(page)).toHaveAttribute("data-update", "available");
        await expect(settingsBadgeDot(page)).toBeVisible();

        const d = await openSettingsDialog(page);
        await expect(updateRunningReadout(d)).toHaveText(`v${OLD_VERSION}`);
        // The Available readout carries the age of the last successful check (the
        // daemon's own on-listen check, here) alongside the version.
        await expect(updateAvailableReadout(d)).toHaveText(`v${NEW_VERSION} · checked now`);
        await expect(updateCheckToggle(d)).toBeChecked();
        await expect(updateApplyButton(d)).toBeEnabled();
        await expect(updateRestartButton(d)).toBeEnabled();
        return d;
      });

    await test.step("unchecking the toggle clears the badge and available version; rechecking triggers an immediate check (E3, REQ-3, INV-1; plan rail-card-improvements-2 REQ-11)", async () => {
      await expect(settingsBadgeDot(page)).toBeVisible();
      await expect(updateCheckToggle(dialog)).toBeChecked();

      await updateCheckToggle(dialog).uncheck();
      await expect(settingsBadgeDot(page)).toBeHidden();
      // Clearing the badge removes both attributes it set, not only the dot.
      await expect(settingsButton(page)).not.toHaveAttribute("aria-label");
      await expect(settingsButton(page)).not.toHaveAttribute("data-update");
      // Turning the toggle off clears `checkedAt`, which reads as the same "no data yet"
      // state a session that has never checked shows.
      await expect(updateAvailableReadout(dialog)).toHaveText("not checked yet");

      const countBefore = fakeServer.requestCount("/latest");
      await updateCheckToggle(dialog).check();
      await expect.poll(() => fakeServer.requestCount("/latest")).toBeGreaterThan(countBefore);
      await expect(settingsBadgeDot(page)).toBeVisible();
      // Rechecking is itself a successful check, so the age suffix reappears.
      await expect(updateAvailableReadout(dialog)).toHaveText(`v${NEW_VERSION} · checked now`);
    });

    await test.step("clicking Update swaps the on-disk binary and reports Updated without restarting the running process (E4, User Flow 2)", async () => {
      await expect(settingsBadgeDot(page)).toBeVisible();
      const shaBefore = await sha256File(stagedPath);
      expect(shaBefore).toBe(await sha256File(oldBinary));

      // Holds the WHOLE fake server (not just the archive), so the apply pipeline sits
      // deterministically in "downloading" until release() — a fast local fixture would
      // otherwise race past that phase before the assertion below ever polls it.
      fakeServer.hold();
      await updateApplyButton(dialog).click();
      await expect(updateStatusLine(dialog)).toHaveText(`Downloading v${NEW_VERSION}…`);
      await expect(updateSection(dialog)).toHaveAttribute("aria-busy", "true");
      fakeServer.release();

      await expect(updateStatusLine(dialog)).toHaveText(
        `Updated to v${NEW_VERSION}. Restart musterd to finish.`,
      );
      await expect(updateSection(dialog)).not.toHaveAttribute("aria-busy", "true");
      await expect(updateApplyButton(dialog)).toBeDisabled();
      await expect(updateRestartButton(dialog)).toHaveText("Restart now");
      await expect(settingsBadgeDot(page)).toBeHidden();
      // The process itself hasn't restarted — its own Running readout (which duplicates
      // `hello.daemon.version`, kb:anchor/ws.update — one object, one source) still reads OLD.
      await expect(updateRunningReadout(dialog)).toHaveText(`v${OLD_VERSION}`);

      const shaAfter = await sha256File(stagedPath);
      expect(shaAfter).toBe(await sha256File(newBinary));
      expect(shaAfter).not.toBe(shaBefore);

      const { stdout } = await execFileAsync(stagedPath, ["-version"]);
      expect(stdout).toContain(NEW_VERSION);

      expect(fakeServer.requestCount(`/download/${NEW_TAG}/${assetName}`)).toBe(1);
    });

    await test.step("Restart now after a plain Update shows the confirm and completes with no second download (E15, REQ-25)", async () => {
      const archivePath = `/download/${NEW_TAG}/${assetName}`;
      const countBeforeRestart = fakeServer.requestCount(archivePath);

      const confirm = await openUpdateRestartConfirm(page, dialog);
      await expect(confirm).toBeVisible();
      await restartConfirmButton(confirm).click();

      const banner = page.getByRole("alert");
      await expect(banner).toBeVisible();
      await expect(banner).toBeHidden();

      const after = await openSettingsDialog(page);
      await expect(updateRunningReadout(after)).toHaveText(`v${NEW_VERSION}`);
      // The restarted daemon's own on-listen check refreshes `checkedAt`.
      await expect(updateAvailableReadout(after)).toHaveText("up to date · checked now");
      // Semantics per kb:anchor/update.apply: `installed` already equalled `available`,
      // so the restart-only apply skips the download entirely — no second archive fetch.
      expect(fakeServer.requestCount(archivePath)).toBe(countBeforeRestart);
    });
  } finally {
    if (staged) await staged.cleanup();
    await cleanup();
  }
});

// Release checks that never find anything newer, on a 1 s check interval: equal, then older,
// then the pref turned off across a restart, then a manual check with the pref still off.
test("an equal then older release reads up to date with no badge; with the pref off a restarted daemon never checks on its own, and Check now still does", async ({
  page,
  startDaemon,
}) => {
  const { fakeServer, pubKeyPath, cleanup } = await startReleaseServer();
  let staged: StagedBinary | undefined;
  try {
    const oldBinary = await buildVersionedMusterd(OLD_VERSION);
    staged = await stageBinary(oldBinary);
    const equalTag = `v${OLD_VERSION}`;
    await fakeServer.publish({ tag: equalTag, binaryPath: oldBinary });
    fakeServer.setLatest(equalTag);
    const daemon = await startDaemon({
      binary: staged.path,
      updateBaseURL: fakeServer.baseURL,
      updatePublicKeyFile: pubKeyPath,
      updateCheckInterval: "1s",
    });

    await page.goto(daemon.dashboardUrl);
    const dialog = await openSettingsDialog(page);

    await test.step("fake latest equal to running, then older: Available reads up to date and no badge either way (E10, D9, edge case 4)", async () => {
      // Every successful check carries the age suffix.
      await expect(updateAvailableReadout(dialog)).toHaveText("up to date · checked now");
      await expect(settingsBadgeDot(page)).toBeHidden();

      // Reuses oldBinary's bytes as filler content — this release's archive is never
      // downloaded (older than running is never `available`), only its tag/comparison.
      const olderTag = "v0.0.9";
      await fakeServer.publish({ tag: olderTag, binaryPath: oldBinary });
      const countBefore = fakeServer.requestCount("/latest");
      fakeServer.setLatest(olderTag);
      await expect.poll(() => fakeServer.requestCount("/latest")).toBeGreaterThan(countBefore);
      await expect(updateAvailableReadout(dialog)).toHaveText("up to date · checked now");
      await expect(settingsBadgeDot(page)).toBeHidden();
    });

    await test.step("pref persisted off across a daemon restart: two check intervals pass with zero further /latest requests (E2, INV-1, edge case 6)", async () => {
      await updateCheckToggle(dialog).uncheck();
      // Confirms the PUT (and its broadcast) landed before restarting — this dashboard
      // never renders the checkbox optimistically.
      await expect(updateCheckToggle(dialog)).not.toBeChecked();

      // Whatever this FIRST lifetime's checks did to requestCount("/latest") is irrelevant —
      // the "startup with the pref persisted off" clause is about the SECOND lifetime,
      // below, which must never touch /latest at all.
      await daemon.restart();
      const countAtRestart = fakeServer.requestCount("/latest");
      // Two full "-update-check-interval"s (1s each) plus margin, on the daemon's own
      // clock — the one legitimate fixed hold, proving nothing happened over a bounded
      // window (helpers/fixtures.ts).
      await settleFor(page, 2_500);
      expect(fakeServer.requestCount("/latest")).toBe(countAtRestart);

      await page.goto(daemon.dashboardUrl);
      await expect(settingsBadgeDot(page)).toBeHidden();
    });

    await test.step("with daily checking off from startup, the Available readout reads not checked yet, and pressing Check now replaces it with a checked age (E10)", async () => {
      // The second lifetime booted with the pref already persisted off, so its own
      // immediate on-listen check never fired, leaving `checkedAt` null at load.
      const after = await openSettingsDialog(page);
      await expect(updateCheckToggle(after)).not.toBeChecked();
      await expect(updateAvailableReadout(after)).toHaveText("not checked yet");

      // A user-initiated check runs regardless of the pref. The latest tag (older than
      // running) reads up to date.
      await expect(updateCheckButton(after)).toBeEnabled();
      await updateCheckButton(after).click();
      await expect(updateAvailableReadout(after)).toHaveText(/^up to date · checked now$/);
    });
  } finally {
    if (staged) await staged.cleanup();
    await cleanup();
  }
});

test("Update and restart keeps both Claude sessions and the tmux server, closes only the plain shell, reloads the page on the same port and tokens, and shows the new version", async ({
  page,
  startDaemon,
}) => {
  const { fakeServer, pubKeyPath, cleanup } = await startReleaseServer();
  const dirA = await scratchDirectory();
  const dirB = await scratchDirectory();
  let staged: StagedBinary | undefined;
  try {
    staged = await stageInstaller(OLD_VERSION);
    const newBinary = await buildVersionedMusterd(NEW_VERSION);
    await fakeServer.publish({ tag: NEW_TAG, binaryPath: newBinary });
    fakeServer.setLatest(NEW_TAG);
    // Every scratch daemon already runs on its own freshly allocated `-port` and a
    // scratch `-data-dir`/`-tmux-socket` (helpers/daemon.ts's spawnAndWait), so every
    // daemon this harness starts already IS "non-default" by construction.
    const daemon = await startDaemon({
      binary: staged.path,
      updateBaseURL: fakeServer.baseURL,
      updatePublicKeyFile: pubKeyPath,
    });
    const uiTokenBefore = daemon.uiToken;
    const ingestTokenBefore = daemon.ingestToken;
    const baseURLBefore = daemon.baseURL;

    // The 3 s is a duration, not just an eventual outcome — a bare `toBeHidden()`
    // inherits the 15 s expect timeout, so a confirmation that lingers for anywhere up
    // to ~15 s would still pass. `addInitScript` re-runs on every fresh document this
    // `page` loads, including the reload the restart triggers, so the observer is
    // attached from the confirmation's very first paint on the post-reload page —
    // reading its own text/hidden mutations, not Playwright's poll timing, is what makes
    // the recorded shown/hidden timestamps trustworthy to within a few ms.
    await page.addInitScript(() => {
      const attach = (): void => {
        const banner = document.getElementById("banner");
        if (!banner) return;
        const events: Array<{ t: number; hidden: boolean; text: string }> = [];
        const observer = new MutationObserver(() => {
          events.push({
            t: performance.now(),
            hidden: Boolean(banner.hidden),
            text: banner.textContent ?? "",
          });
        });
        observer.observe(banner, {
          attributes: true,
          attributeFilter: ["hidden"],
          childList: true,
          subtree: true,
          characterData: true,
        });
        (window as unknown as { __bannerEvents?: typeof events }).__bannerEvents = events;
      };
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", attach);
      } else {
        attach();
      }
    });

    await page.goto(daemon.dashboardUrl);
    const sessionA = await launchSession(page, daemon, {
      directory: dirA.path,
      title: "restart-e6-a",
    });
    const sessionB = await launchSession(page, daemon, {
      directory: dirB.path,
      title: "restart-e6-b",
    });
    const shellTarget = shellTmuxTarget(sessionA.id);

    const before =
      await test.step("the restart confirm reads none with no shell open, then names the one plain shell (E5 and E6 confirm)", async () => {
        await expect(settingsBadgeDot(page)).toBeVisible();
        const dialog = await openSettingsDialog(page);
        await expect(updateRunningReadout(dialog)).toHaveText(`v${OLD_VERSION}`);
        await expect(updateAvailableReadout(dialog)).toHaveText(`v${NEW_VERSION} · checked now`);

        // No shell yet — open the confirm, read the "none" phrasing, then Cancel: nothing
        // may actually restart from this half.
        let confirm = await openUpdateRestartConfirm(page, dialog);
        await expect(restartConfirmBody(confirm)).toHaveText(
          "No plain-terminal shells are open. Claude sessions keep running and are re-adopted after the restart.",
        );
        await restartConfirmCancelButton(confirm).click();
        await expect(confirm).toBeHidden();

        const shell = await createShellViaApi(page, daemon.baseURL, sessionA.id);
        expect(shell.created).toBe(true);
        expect(await daemon.tmuxSessions()).toContain(shellTarget);

        const pids = {
          paneA: await daemon.tmuxDisplay(sessionA.tmuxTarget, "#{pane_pid}"),
          paneB: await daemon.tmuxDisplay(sessionB.tmuxTarget, "#{pane_pid}"),
          server: await daemon.tmuxDisplay(sessionA.tmuxTarget, "#{pid}"),
        };

        // A marker on `window` survives only a WS reconnect (resilience.spec.ts already
        // proves an ordinary kill/restart never reloads); its disappearance is independent
        // proof that the `location.reload()` actually ran, alongside the confirmation banner.
        await page.evaluate(() => {
          (window as unknown as { __e2eMarker?: string }).__e2eMarker = "before-restart";
        });

        confirm = await openUpdateRestartConfirm(page, dialog);
        await expect(restartConfirmBody(confirm)).toHaveText(
          /^1 plain-terminal shell will close: restart-e6-a/,
        );
        await restartConfirmButton(confirm).click();
        return pids;
      });

    await test.step("Update and restart reloads the page: a pre-restart window marker is gone afterwards, the banner confirms the new version then hides, and Running shows it (E5, E6, REQ-16, REQ-17)", async () => {
      // Only the settled, post-reload confirmation is asserted — the transient
      // "Updating musterd… — restarting" banner is a sub-second display during a real
      // restart, which review-browser watches.
      const banner = page.getByRole("alert");
      await expect(banner).toHaveText(`Updated to v${NEW_VERSION}.`);
      await expect(banner).toHaveClass(/\bneutral\b/);
      // Shortened from the config's 15 s default (per the harness's "shorten only"
      // rule): the hide is scheduled within ~100 ms of the 3 s mark, so 4.5 s leaves
      // margin for jitter while still failing fast on the pre-fix ~4 s behaviour.
      await expect(banner).toBeHidden({ timeout: 4_500 });

      const elapsedMs = await page.evaluate((wantText) => {
        const events = (
          window as unknown as {
            __bannerEvents?: Array<{ t: number; hidden: boolean; text: string }>;
          }
        ).__bannerEvents;
        if (!events) return null;
        const shownEvent = events.find((e) => !e.hidden && e.text === wantText);
        if (!shownEvent) return null;
        const hiddenEvent = events.find((e) => e.t > shownEvent.t && e.hidden);
        if (!hiddenEvent) return null;
        return hiddenEvent.t - shownEvent.t;
      }, `Updated to v${NEW_VERSION}.`);
      // kb:adr/update-restart-reloads-dashboard: the confirmation hides within about
      // 100 ms of the 3 s mark, widened for scheduling jitter without admitting a
      // ~1 s-late regression (a confirmation left to the next 1 s render tick instead
      // of its own scheduled hide misses this window by hundreds of ms).
      expect(elapsedMs).not.toBeNull();
      expect(elapsedMs as number).toBeGreaterThan(2_700);
      expect(elapsedMs as number).toBeLessThan(3_400);

      expect(
        await page.evaluate(() => (window as unknown as { __e2eMarker?: string }).__e2eMarker),
      ).toBeUndefined();

      const dialog = await openSettingsDialog(page);
      await expect(updateRunningReadout(dialog)).toHaveText(`v${NEW_VERSION}`);
      // The restarted daemon's own on-listen check refreshes `checkedAt`.
      await expect(updateAvailableReadout(dialog)).toHaveText("up to date · checked now");
      await settingsCloseButton(dialog).click();
    });

    await test.step("Update and restart with two Claude sessions and a plain shell names the shell in the confirm, then removes only the shell (E6, INV-5 two-session case)", async () => {
      expect(await daemon.tmuxSessions()).not.toContain(shellTarget);
      // Both Claude sessions' panes — and the tmux server itself — are untouched by the
      // re-exec; only the plain-terminal shell (killed by the reconcile sweep,
      // kb:anchor/sessions.shell / kb:anchor/state.liveness, covered by reconcile.spec.ts) is gone.
      expect(await daemon.tmuxDisplay(sessionA.tmuxTarget, "#{pane_pid}")).toBe(before.paneA);
      expect(await daemon.tmuxDisplay(sessionB.tmuxTarget, "#{pane_pid}")).toBe(before.paneB);
      expect(await daemon.tmuxDisplay(sessionA.tmuxTarget, "#{pid}")).toBe(before.server);
    });

    await test.step("Update and restart brings back the same Claude session, its terminal, and an unchanged tmux pane PID (E5, INV-5 one-session case)", async () => {
      const card = sessionCard(page, "restart-e6-a");
      await expect(card).toBeVisible();
      await card.click();
      await expect(terminalRegion(page, "restart-e6-a")).toContainText("MUSTER-STUB-READY");
    });

    await test.step("Update and restart returns the dashboard on the same port and data dir (E12, INV-7)", async () => {
      // All three survive the re-exec verbatim, observed as "the same origin and tokens
      // answer after the restart", not a fresh instance's.
      expect(daemon.baseURL).toBe(baseURLBefore);
      expect(daemon.uiToken).toBe(uiTokenBefore);
      expect(daemon.ingestToken).toBe(ingestTokenBefore);
      const res = await page.request.get(`${daemon.baseURL}/healthz`);
      expect(res.status()).toBe(200);
    });
  } finally {
    if (staged) await staged.cleanup();
    await dirA.cleanup();
    await dirB.cleanup();
    await cleanup();
  }
});

test("every refused or failed Update leaves the on-disk binary byte-identical, and Check now against a stopped host keeps the known version", async ({
  page,
  startDaemon,
}) => {
  const { fakeServer, pubKeyPath, cleanup } = await startReleaseServer();
  let staged: StagedBinary | undefined;
  try {
    staged = await stageInstaller(OLD_VERSION);
    const stagedPath = staged.path;
    const newBinary = await buildVersionedMusterd(NEW_VERSION);
    await fakeServer.publish({ tag: NEW_TAG, binaryPath: newBinary });
    fakeServer.setLatest(NEW_TAG);
    const daemon = await startDaemon({
      binary: staged.path,
      updateBaseURL: fakeServer.baseURL,
      updatePublicKeyFile: pubKeyPath,
    });

    await page.goto(daemon.dashboardUrl);
    await expect(settingsBadgeDot(page)).toBeVisible();
    const dialog = await openSettingsDialog(page);

    await test.step("each verification refusal reports Update failed and leaves the on-disk binary byte-identical (E7, INV-3, REQ-24)", async () => {
      const kinds: TamperKind[] = ["checksums", "missing-minisig", "foreign-key", "sha-mismatch"];
      for (const kind of kinds) {
        // A fresh, intact release re-published under the same tag, then tampered one way.
        await fakeServer.publish({ tag: NEW_TAG, binaryPath: newBinary });
        fakeServer.tamper(NEW_TAG, kind);
        const shaBefore = await sha256File(stagedPath);

        // Held until the apply is seen in flight, so each kind's "Update failed" is this
        // attempt's own, never the previous kind's line still showing.
        fakeServer.hold();
        await updateApplyButton(dialog).click();
        await expect(updateStatusLine(dialog)).toHaveText(`Downloading v${NEW_VERSION}…`);
        fakeServer.release();
        await expect(updateStatusLine(dialog)).toHaveText(/^Update failed: /);

        const shaAfter = await sha256File(stagedPath);
        expect(shaAfter, `binary hash changed after a refused apply (tamper kind: ${kind})`).toBe(
          shaBefore,
        );
        await expect(updateApplyButton(dialog)).toBeEnabled();
      }
    });

    await test.step("Update fails with the exact download-failure sentence when the release host stops before the click, leaving the on-disk binary byte-identical (E4, REQ-9)", async () => {
      // The on-listen check succeeded before the host stops, so Update is enabled and the
      // download itself — not the version check — is what fails. Stopping the fake server
      // is the sanctioned way to make the release host fail.
      const shaBefore = await sha256File(stagedPath);
      await fakeServer.stop();
      await updateApplyButton(dialog).click();

      const assetName = archiveAssetName(NEW_VERSION, goArch());
      await expect(updateStatusLine(dialog)).toHaveText(
        `Update failed: couldn't download ${assetName} (connection refused); nothing was installed`,
      );
      expect(await sha256File(stagedPath)).toBe(shaBefore);
    });

    await test.step("pressing Check now against a stopped release host shows a reason in the status line while the Available readout keeps its previous value (E11)", async () => {
      // The daemon's own on-listen check succeeded before the host stopped.
      await expect(updateAvailableReadout(dialog)).toHaveText(`v${NEW_VERSION} · checked now`);
      await updateCheckButton(dialog).click();
      await expect(updateStatusLine(dialog)).toHaveText(/fail/i);
      await test.step("Check now against a stopped release host shows the exact couldn't-reach-the-release-host sentence (E3, REQ-8)", async () => {
        await expect(updateStatusLine(dialog)).toHaveText(
          "update check failed: couldn't reach the release host (connection refused)",
        );
      });
      // A transient check failure never erases a known version — the readout (and its
      // age suffix, still reflecting the earlier successful check) is untouched.
      await expect(updateAvailableReadout(dialog)).toHaveText(`v${NEW_VERSION} · checked now`);
    });
  } finally {
    if (staged) await staged.cleanup();
    await cleanup();
  }
});

// The request-count half of the dev-build test; the dialog's dev-build display (the readout, the missing
// Update buttons, the hidden badge) is the render test.
test("a dev build never checks: zero /latest requests with a newer release published (E8, REQ-8)", async ({
  page,
  startDaemon,
}) => {
  const { fakeServer, pubKeyPath, cleanup } = await startReleaseServer();
  try {
    const newBinary = await buildVersionedMusterd(NEW_VERSION);
    await fakeServer.publish({ tag: NEW_TAG, binaryPath: newBinary });
    fakeServer.setLatest(NEW_TAG);
    // No `binary` override — the harness's own bin/musterd, stamped by `git describe`
    // (e.g. "v0.10.0-4-ge5102b8"), is a dev build by construction
    // Implementation Notes > E2E harness).
    const daemon = await startDaemon({
      updateBaseURL: fakeServer.baseURL,
      updatePublicKeyFile: pubKeyPath,
    });

    await page.goto(daemon.dashboardUrl);
    const dialog = await openSettingsDialog(page);
    await expect(updateAvailableReadout(dialog)).toHaveText("not checked (development build)");
    await expect(settingsBadgeDot(page)).toBeHidden();

    await settleFor(page, 500);
    expect(fakeServer.requestCount("/latest")).toBe(0);
  } finally {
    await cleanup();
  }
});

test("a binary staged under $HOMEBREW_PREFIX badges but disables both buttons with the brew remedy (E9, REQ-21, edge case 11)", async ({
  page,
  startDaemon,
}) => {
  const { fakeServer, pubKeyPath, cleanup } = await startReleaseServer();
  let scratchRoot: string | undefined;
  let staged: StagedBinary | undefined;
  try {
    const oldBinary = await buildVersionedMusterd(OLD_VERSION);
    const newBinary = await buildVersionedMusterd(NEW_VERSION);
    await fakeServer.publish({ tag: NEW_TAG, binaryPath: newBinary });
    fakeServer.setLatest(NEW_TAG);

    // Homebrew simulation per the plan's own E2E harness note: `$HOMEBREW_PREFIX` in
    // the daemon's env (what `brew shellenv` exports) — no fake flag.
    scratchRoot = await mkdtemp(join(tmpdir(), "muster-e2e-brew-"));
    // `mkdtemp(tmpdir())` on macOS returns a `/var/folders/...` path that is itself a
    // symlink to `/private/var/folders/...`; `cmd/musterd`'s startup classification
    // resolves its own exePath through `filepath.EvalSymlinks` before comparing it
    // against `$HOMEBREW_PREFIX` (internal/selfupdate/install.go's `withinDir`, a plain
    // path-prefix comparison, not a filesystem stat), so an unresolved prefix here never
    // matches the resolved exePath and the daemon falls through to "installer" instead of
    // "homebrew". Resolve once so both sides compare the same real path — same class of
    // fix as the unmanaged case, which self-resolves because its `.git`-ancestor walk
    // is an `os.Stat` (filesystem identity, not string comparison) rather than a prefix
    // match.
    const brewPrefix = join(await realpath(scratchRoot), "brew");
    const brewBinDir = join(brewPrefix, "bin");
    await mkdir(brewBinDir, { recursive: true });
    staged = await stageBinary(oldBinary, brewBinDir);

    const daemon = await startDaemon({
      binary: staged.path,
      env: { HOMEBREW_PREFIX: brewPrefix },
      updateBaseURL: fakeServer.baseURL,
      updatePublicKeyFile: pubKeyPath,
    });

    await page.goto(daemon.dashboardUrl);
    await expect(settingsBadgeDot(page)).toBeVisible();
    const dialog = await openSettingsDialog(page);
    await expect(updateAvailableReadout(dialog)).toHaveText(`v${NEW_VERSION} · checked now`);
    await expect(updateApplyButton(dialog)).toBeDisabled();
    await expect(updateRestartButton(dialog)).toBeDisabled();
    await expect(updateStatusLine(dialog)).toContainText("brew upgrade musterd");
  } finally {
    if (staged) await staged.cleanup();
    await cleanup();
    if (scratchRoot) await rm(scratchRoot, { recursive: true, force: true });
  }
});

test("two pages clicking Update while the archive is held: exactly one download, both report Updated (E11, REQ-20)", async ({
  page,
  startDaemon,
}) => {
  const { fakeServer, pubKeyPath, cleanup } = await startReleaseServer();
  let page2Closed = false;
  const page2 = await page.context().newPage();
  let staged: StagedBinary | undefined;
  try {
    staged = await stageInstaller(OLD_VERSION);
    const newBinary = await buildVersionedMusterd(NEW_VERSION);
    const { assetName } = await fakeServer.publish({ tag: NEW_TAG, binaryPath: newBinary });
    fakeServer.setLatest(NEW_TAG);
    const daemon = await startDaemon({
      binary: staged.path,
      updateBaseURL: fakeServer.baseURL,
      updatePublicKeyFile: pubKeyPath,
    });

    await page.goto(daemon.dashboardUrl);
    await page2.goto(daemon.dashboardUrl);
    await expect(settingsBadgeDot(page)).toBeVisible();
    await expect(settingsBadgeDot(page2)).toBeVisible();
    const dialog1 = await openSettingsDialog(page);
    const dialog2 = await openSettingsDialog(page2);

    fakeServer.hold();
    // Neither ordering of two literal `.click()`s (sequential, nor raced via
    // Promise.all) can ever land both: whichever click starts the apply first triggers
    // an `update` broadcast (phase -> downloading, which disables the Update button on
    // EVERY connected window per the Text rules' "phase not in flight" clause) that
    // reaches the OTHER page over its own websocket well inside the ~2-stable-frame
    // actionability wait Playwright's own `.click()` imposes per page/CDP session —
    // confirmed by running it both ways: whichever side goes through `.click()` loses to
    // whichever side has no such polling overhead, deterministically, never a close
    // race. That polling wait is the test tool's own artifact, not a constraint a real
    // second browser window has (its click handler dispatches the fetch synchronously,
    // no multi-frame stability wait first) — so it is not evidence of anything about the
    // product, and asserting through it would just be testing Playwright's click timing.
    // Both windows instead fire the exact same authenticated request their own click
    // handler would (src/api.ts's `applyUpdate` — same endpoint, body and same-origin
    // credentials), from each page's own request context, landing as two independent,
    // genuinely concurrent `POST /api/update/apply` calls — the actual object the daemon
    // serialises. The click test already proves the button's click wiring reaches this same
    // endpoint; this test's job is the concurrency guarantee and both windows converging via
    // the broadcast, not re-proving the click-to-fetch wiring.
    const applyBody = { headers: { "Content-Type": "application/json" }, data: { restart: false } };
    const [res1, res2] = await Promise.all([
      page.request.post(`${daemon.baseURL}/api/update/apply`, applyBody),
      page2.request.post(`${daemon.baseURL}/api/update/apply`, applyBody),
    ]);
    expect(res1.status()).toBe(202);
    expect(res2.status()).toBe(202);
    await expect(updateStatusLine(dialog1)).toHaveText(`Downloading v${NEW_VERSION}…`);
    fakeServer.release();

    await expect(updateStatusLine(dialog1)).toHaveText(
      `Updated to v${NEW_VERSION}. Restart musterd to finish.`,
    );
    await expect(updateStatusLine(dialog2)).toHaveText(
      `Updated to v${NEW_VERSION}. Restart musterd to finish.`,
    );
    expect(fakeServer.requestCount(`/download/${NEW_TAG}/${assetName}`)).toBe(1);
    await page2.close();
    page2Closed = true;
  } finally {
    if (staged) await staged.cleanup();
    if (!page2Closed) await page2.close();
    await cleanup();
  }
});

test("a binary staged inside a scratch git tree badges but disables both buttons with the checkout root in the remedy; removing .git and pressing Check now enables Update", async ({
  page,
  startDaemon,
}) => {
  const { fakeServer, pubKeyPath, cleanup } = await startReleaseServer();
  let scratchRoot: string | undefined;
  let staged: StagedBinary | undefined;
  try {
    const oldBinary = await buildVersionedMusterd(OLD_VERSION);
    const newBinary = await buildVersionedMusterd(NEW_VERSION);
    await fakeServer.publish({ tag: NEW_TAG, binaryPath: newBinary });
    fakeServer.setLatest(NEW_TAG);

    // Unmanaged simulation: `git init` in the staging dir (never `git config user.*` —
    // CLAUDE.md hard rule — a bare `git init` with no commit is enough for the
    // classifier's ".git ancestor" check). Same symlink-resolution precedent as the
    // Homebrew test: `mkdtemp(tmpdir())` on macOS returns a `/var/folders/...` symlink to
    // `/private/var/folders/...`, and the `<root>` is built from the daemon's own resolved
    // executable path, so the expected string must be built from the resolved form.
    scratchRoot = await mkdtemp(join(tmpdir(), "muster-e2e-settings-git-"));
    const resolvedRoot = await realpath(scratchRoot);
    staged = await stageBinary(oldBinary, resolvedRoot);
    const stagedPath = staged.path;
    await execFileAsync("git", ["init"], { cwd: resolvedRoot });

    const daemon = await startDaemon({
      binary: staged.path,
      updateBaseURL: fakeServer.baseURL,
      updatePublicKeyFile: pubKeyPath,
    });

    await page.goto(daemon.dashboardUrl);
    const dialog =
      await test.step("a binary staged inside a scratch git tree badges but disables both buttons naming the installer (E13, REQ-21, edge case 9)", async () => {
        await expect(settingsBadgeDot(page)).toBeVisible();
        const d = await openSettingsDialog(page);
        await expect(updateAvailableReadout(d)).toHaveText(`v${NEW_VERSION} · checked now`);
        await expect(updateApplyButton(d)).toBeDisabled();
        await expect(updateRestartButton(d)).toBeDisabled();
        await expect(updateStatusLine(d)).toHaveText(/install\.sh|curl/i);
        return d;
      });

    await test.step("a binary staged inside a scratch git tree shows the checkout root in the remedy; removing .git and pressing Check now enables Update and clears the status line (E1, REQ-2)", async () => {
      await expect(updateStatusLine(dialog)).toHaveText(
        `can't update ${stagedPath}: it is inside the git checkout ${resolvedRoot} — install with: curl -fsSL https://raw.githubusercontent.com/Zalaras/muster/main/scripts/install.sh | sh`,
      );
      // kb:adr/update-remedy-names-path-and-cause: the remedy's long unbreakable tokens
      // (the checkout root here) must not widen the dialog past its own edge, clipping the
      // Theme/Rail-card controls beside the status line — `toHaveText` above never touches
      // either box.
      await expectRemedyContained(dialog);

      await rm(join(resolvedRoot, ".git"), { recursive: true, force: true });
      await updateCheckButton(dialog).click();
      await expect(updateApplyButton(dialog)).toBeEnabled();
      await expect(updateRestartButton(dialog)).toBeEnabled();
      await expect(updateStatusLine(dialog)).toHaveText("");
    });
  } finally {
    if (staged) await staged.cleanup();
    await cleanup();
    if (scratchRoot) await rm(scratchRoot, { recursive: true, force: true });
  }
});

test("`musterd -update` while the daemon runs is detected within one tick, showing Restart now with no click (E14, REQ-26)", async ({
  page,
  startDaemon,
}) => {
  const { fakeServer, pubKeyPath, cleanup } = await startReleaseServer();
  let staged: StagedBinary | undefined;
  try {
    staged = await stageInstaller(OLD_VERSION);
    const newBinary = await buildVersionedMusterd(NEW_VERSION);
    await fakeServer.publish({ tag: NEW_TAG, binaryPath: newBinary });
    fakeServer.setLatest(NEW_TAG);
    const daemon = await startDaemon({
      binary: staged.path,
      updateBaseURL: fakeServer.baseURL,
      updatePublicKeyFile: pubKeyPath,
      updateCheckInterval: "2s",
    });

    await page.goto(daemon.dashboardUrl);
    await expect(settingsBadgeDot(page)).toBeVisible();
    const dialog = await openSettingsDialog(page);

    // A second, one-shot process swaps the SAME on-disk file the running daemon was
    // launched from, entirely out of band from the daemon's own apply pipeline (edge
    // case 23) — the `-update` CLI path.
    const { stdout } = await execFileAsync(staged.path, [
      "-update",
      "-update-base-url",
      fakeServer.baseURL,
      "-update-public-key-file",
      pubKeyPath,
    ]);
    expect(stdout).toContain(NEW_VERSION);

    // No click anywhere above — the periodic stat+probe alone must set `installed`.
    await expect(updateStatusLine(dialog)).toHaveText(
      `Updated to v${NEW_VERSION}. Restart musterd to finish.`,
    );
    await expect(updateRestartButton(dialog)).toHaveText("Restart now");

    // A confirm left open when the daemon goes away closes with the connection: a request
    // against a dead daemon cannot be confirmed as done.
    const confirm = await openUpdateRestartConfirm(page, dialog);
    await expect(confirm).toBeVisible();
    await daemon.kill();
    await expect(confirm).toBeHidden();
  } finally {
    if (staged) await staged.cleanup();
    await cleanup();
  }
});

test("a binary staged in a chmod 0555 directory shows the not-writable remedy; chmod 0755 and pressing Check now enables Update (E2, REQ-1)", async ({
  page,
  startDaemon,
}) => {
  const { fakeServer, pubKeyPath, cleanup } = await startReleaseServer();
  let scratchRoot: string | undefined;
  let staged: StagedBinary | undefined;
  let restoredPerms = false;
  try {
    const oldBinary = await buildVersionedMusterd(OLD_VERSION);
    const newBinary = await buildVersionedMusterd(NEW_VERSION);
    await fakeServer.publish({ tag: NEW_TAG, binaryPath: newBinary });
    fakeServer.setLatest(NEW_TAG);

    scratchRoot = await mkdtemp(join(tmpdir(), "muster-e2e-settings-perm-"));
    const resolvedRoot = await realpath(scratchRoot);
    staged = await stageBinary(oldBinary, resolvedRoot);
    await chmod(resolvedRoot, 0o555);

    const daemon = await startDaemon({
      binary: staged.path,
      updateBaseURL: fakeServer.baseURL,
      updatePublicKeyFile: pubKeyPath,
    });

    await page.goto(daemon.dashboardUrl);
    await expect(settingsBadgeDot(page)).toBeVisible();
    const dialog = await openSettingsDialog(page);
    await expect(updateStatusLine(dialog)).toHaveText(
      `can't update ${staged.path}: ${resolvedRoot} is not writable (permission denied) — install with: curl -fsSL https://raw.githubusercontent.com/Zalaras/muster/main/scripts/install.sh | sh`,
    );
    await expect(updateApplyButton(dialog)).toBeDisabled();
    await expect(updateRestartButton(dialog)).toBeDisabled();
    // kb:adr/update-remedy-names-path-and-cause: the remedy's long unbreakable tokens
    // (the staged path here) must not widen the dialog past its own edge, clipping the
    // Theme/Rail-card controls beside the status line — `toHaveText` above never touches
    // either box.
    await expectRemedyContained(dialog);

    // Restored on the happy path here, and in `finally` below for a thrown assertion
    // (the plan's own Implementation Notes calls out exactly this: the chmod must be
    // undone so cleanup can delete the directory either way).
    await chmod(resolvedRoot, 0o755);
    restoredPerms = true;
    await updateCheckButton(dialog).click();
    await expect(updateApplyButton(dialog)).toBeEnabled();
    await expect(updateRestartButton(dialog)).toBeEnabled();
    await expect(updateStatusLine(dialog)).toHaveText("");
  } finally {
    if (!restoredPerms && scratchRoot) {
      await chmod(scratchRoot, 0o755).catch(() => {});
    }
    if (staged) await staged.cleanup();
    await cleanup();
    if (scratchRoot) await rm(scratchRoot, { recursive: true, force: true });
  }
});

// No release is published at first, so every held check settles as a failure (`/latest`
// 404s once let through) — until the last step publishes one. `page.clock` is installed before
// the page loads: the first step freezes it so main.ts's periodic `setInterval(app.render,
// 1000)` cannot paper over a render `check()` forgot to issue (Playwright's clock fakes only
// Date/timers, never the fetch/WebSocket I/O of the daemon round trip), and the second step
// advances it past a render tick instead of waiting one out in real time.
test("Check now with nothing published renders its own start and result without a tick, keeps keyboard focus through a held check, and shows a release published later", async ({
  page,
  startDaemon,
}) => {
  const { fakeServer, pubKeyPath, cleanup } = await startReleaseServer();
  let staged: StagedBinary | undefined;
  try {
    staged = await stageInstaller(OLD_VERSION);
    const daemon = await startDaemon({
      binary: staged.path,
      updateBaseURL: fakeServer.baseURL,
      updatePublicKeyFile: pubKeyPath,
    });

    await page.clock.install();
    await page.goto(daemon.dashboardUrl);
    const dialog = await openSettingsDialog(page);
    const checkBtn = updateCheckButton(dialog);
    await expect(checkBtn).toBeEnabled();

    await test.step("Check now disables the button the instant it starts and shows its result the instant it settles, not on the next periodic render tick (e-note-4)", async () => {
      // Freezes the page's own clock from here on — the periodic render tick cannot fire
      // again until a later step advances it. The target is read off the page's own fake
      // clock plus a margin, never Node's wall clock: `pauseAt` refuses a target behind
      // the fake clock ("Cannot fast-forward to the past"). Jumping forward fires any due
      // timers once, which is harmless before the click; nothing can fire after the pause.
      const fakeNow = await page.evaluate(() => Date.now());
      await page.clock.pauseAt(fakeNow + 2000);
      fakeServer.hold();
      await checkBtn.click();

      // No `expect.poll`/timeout here on purpose: `click()` only resolves once the
      // browser's synchronous handling of the click event has completed, so a render
      // `check()` triggers itself is already in the DOM by this point, and the frozen
      // periodic tick could not have supplied it another way.
      expect(await checkBtn.isDisabled()).toBe(true);
      expect(await checkBtn.getAttribute("aria-busy")).toBe("true");

      fakeServer.release();
      // With the clock frozen, only a render `check()`'s own `.then()` callback issues
      // can ever satisfy these.
      await expect(updateStatusLine(dialog)).toHaveText(/fail/i);
      await expect(checkBtn).toBeEnabled();
      await expect(checkBtn).not.toHaveAttribute("aria-busy", "true");
    });

    // Focus lands (#76 sibling): a disabled button drops focus in Chrome, so an in-flight
    // check must leave Check now enabled to the browser (`aria-disabled`) and the button
    // focused from the press through the settle. Focus is placed with `.focus()` as setup;
    // the press itself is a real Enter key.
    await test.step("pressing Check now by keyboard keeps focus on it through the check and after it settles (REQ-3, E4)", async () => {
      const focusOnCheck = () =>
        page.evaluate(() => document.activeElement?.id === "update-check-button");

      await checkBtn.focus();
      expect(await focusOnCheck()).toBe(true);

      fakeServer.hold();
      await page.keyboard.press("Enter");
      await expect(checkBtn).toHaveAttribute("aria-busy", "true");
      expect(await focusOnCheck()).toBe(true);

      // Past one render tick (> 1 s) on the page's clock while the check is still held.
      await page.clock.runFor(1_500);
      expect(await focusOnCheck()).toBe(true);

      fakeServer.release();
      await expect(checkBtn).not.toHaveAttribute("aria-busy", "true");
      await expect(updateStatusLine(dialog)).toHaveText(/fail/i);
      expect(await focusOnCheck()).toBe(true);
    });

    await test.step("pressing Check now with a newer release published shows that version in the Available readout and badges the Settings button (E9)", async () => {
      await page.clock.resume();
      // Every check so far failed, so `checkedAt` is still null: the version shown after
      // this click can only have come from THIS click.
      await expect(updateAvailableReadout(dialog)).toHaveText("not checked yet");
      await expect(settingsBadgeDot(page)).toBeHidden();

      const newBinary = await buildVersionedMusterd(NEW_VERSION);
      await fakeServer.publish({ tag: NEW_TAG, binaryPath: newBinary });
      fakeServer.setLatest(NEW_TAG);

      await checkBtn.click();
      // A successful check, manual or automatic, always carries the age suffix.
      await expect(updateAvailableReadout(dialog)).toHaveText(`v${NEW_VERSION} · checked now`);
      await expect(settingsBadgeDot(page)).toBeVisible();
      await expect(settingsButton(page)).toHaveAttribute(
        "aria-label",
        "Settings, update available",
      );
    });
  } finally {
    if (staged) await staged.cleanup();
    await cleanup();
  }
});

test("dashboard still boots and connects when the window.sessionStorage accessor itself throws", async ({
  page,
  daemon,
}) => {
  // Chrome with site data blocked throws on the `sessionStorage` global GETTER itself,
  // not just its getItem/setItem/removeItem methods — a stricter case than a stubbed
  // StorageLike whose methods throw. `updaterestart.test.ts`'s own "edge 18" case proves
  // `initUpdateRestart` doesn't throw when constructed this way, against a mocked `app`
  // and `reload`; it can't prove the real dashboard still boots and opens its `/ws`
  // connection when `main.ts` constructs every controller against a real
  // `window.sessionStorage` this hostile — only a live page can. `addInitScript` installs
  // the throwing accessor before any page script runs, on the real built bundle.
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", {
      configurable: true,
      get(): never {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    });
  });

  await page.goto(daemon.dashboardUrl);
  await expect(page.getByRole("status")).toHaveText(/connected/i);

  // The ordinary daemon-down banner must still surface in this configuration too, not
  // just the initial connect — a guard that only fixes the boot path and leaves the rest
  // of the dashboard wired to the same throwing global would pass the two lines above and
  // still fail here.
  const banner = page.getByRole("alert");
  await daemon.kill();
  await expect(banner).toBeVisible({ timeout: 15_000 });
  await expect(banner).toHaveText(/musterd unreachable/i);
});

test("a window holding a restart record reloads on a mismatched-protocol reconnect without ever showing the mismatch screen (REQ-16, edge case 17)", async ({
  page,
  daemon,
}) => {
  // Edge case 17: whatever protocolVersion a held record's first post-drop hello
  // carries, the window reloads rather than showing #protocol-mismatch. `location.reload()`
  // only schedules the navigation — ws.ts's dispatch keeps running synchronously past
  // `onHelloArrived`, so a naive gate could paint the mismatch screen for one frame before
  // the reload actually navigates away (this is exactly the race
  // `features/updaterestart.ts`'s `reloading()` plus `features/connection.ts`'s
  // `showProtocolMismatch()` gate close). Never through a real download or a real daemon
  // restart — no release check or apply is involved, so the plain `daemon` fixture is used
  // (per this file's own header note) and the restart record is armed directly by sending
  // a synthetic `update` broadcast over a routed `/ws`, the same technique actions.spec.ts's test and
  // resilience.spec.ts's pop-out test use to force a connection outage without
  // touching the daemon process.
  const MISMATCHED_PROTOCOL_VERSION = 99;

  // Every #protocol-mismatch/#app `hidden` mutation, timestamped on the Node side (not
  // the page's own clock, which resets across the reload this test triggers) via an
  // exposed function — `page.exposeFunction`-installed bindings "survive navigations"
  // (Playwright docs), unlike anything stored on `window`, so the log isn't lost when the
  // fix's own reload fires mid-test.
  const events: Array<{ t: number; mismatchHidden: boolean; appHidden: boolean }> = [];
  await page.exposeFunction(
    "__reportMismatchState",
    (mismatchHidden: boolean, appHidden: boolean) => {
      events.push({ t: Date.now(), mismatchHidden, appHidden });
    },
  );
  // Re-attaches on every fresh document (including the reload), same idiom as the settled-state
  // test above's `#banner` observer.
  await page.addInitScript(() => {
    const attach = (): void => {
      const mismatchEl = document.getElementById("protocol-mismatch");
      const appEl = document.getElementById("app");
      if (!mismatchEl || !appEl) return;
      const report = (): void => {
        (
          window as unknown as {
            __reportMismatchState: (mismatchHidden: boolean, appHidden: boolean) => void;
          }
        ).__reportMismatchState(Boolean(mismatchEl.hidden), Boolean(appEl.hidden));
      };
      report();
      const observer = new MutationObserver(report);
      observer.observe(mismatchEl, { attributes: true, attributeFilter: ["hidden"] });
      observer.observe(appEl, { attributes: true, attributeFilter: ["hidden"] });
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", attach);
    } else {
      attach();
    }
  });

  // Proxies the dashboard's one `/ws` transparently, except: (a) it exposes a way to push
  // a message to the page directly (arming the restart record with no real apply), (b) it
  // exposes a way to close the server-side connection (forcing a real disconnect/
  // reconnect, mirroring a daemon bounce, same technique actions.spec.ts's test
  // uses), and (c) once armed, it rewrites the very next `hello` the real daemon sends to
  // carry an unsupported `protocolVersion` before relaying it — every other frame passes
  // through unchanged.
  const wsRoute: {
    sendToPage: ((raw: string) => void) | null;
    closeServer: (() => Promise<void>) | null;
  } = { sendToPage: null, closeServer: null };
  let rewriteNextHello = false;
  await page.routeWebSocket(/\/ws(\?.*)?$/, (ws) => {
    wsRoute.sendToPage = (raw) => ws.send(raw);
    const server = ws.connectToServer();
    wsRoute.closeServer = () => server.close();
    server.onMessage((message) => {
      if (rewriteNextHello && typeof message === "string") {
        const parsed: unknown = JSON.parse(message);
        if (
          parsed !== null &&
          typeof parsed === "object" &&
          (parsed as { type?: unknown }).type === "hello"
        ) {
          rewriteNextHello = false; // only the reconnect's own first hello is mismatched
          ws.send(JSON.stringify({ ...parsed, protocolVersion: MISMATCHED_PROTOCOL_VERSION }));
          return;
        }
      }
      ws.send(message);
    });
  });

  await page.goto(daemon.dashboardUrl);
  await expect(page.getByRole("status")).toHaveText(/connected/i);

  // Only the reload this test triggers below should land here — the initial `goto`'s own
  // load has already resolved by the time this listener is registered.
  const loadTimes: number[] = [];
  page.on("load", () => loadTimes.push(Date.now()));

  // Arms a held restart record with no real apply — a hand-built, fully valid `update`
  // broadcast (every field `protocol/update.ts`'s `parseUpdateInfo` requires) with
  // `apply.phase: "restarting"`, the one shape `features/updaterestart.ts`'s `app.on(
  // "update", ...)` handler reads to set `record`.
  if (!wsRoute.sendToPage) throw new Error("expected the WS route to be active");
  wsRoute.sendToPage(
    JSON.stringify({
      type: "update",
      update: {
        running: "0.1.0",
        install: "installer",
        remedy: null,
        canCheck: true,
        available: "0.2.0",
        checkedAt: null,
        installed: null,
        apply: { phase: "restarting", version: "0.2.0", error: null },
      },
    }),
  );

  rewriteNextHello = true;
  if (!wsRoute.closeServer) throw new Error("expected the WS route to be active");
  await wsRoute.closeServer();

  // The reconnect's mismatched hello triggers the reload this test is checking for.
  await page.waitForEvent("load", { timeout: 10_000 });
  const reloadAt = loadTimes[0];
  if (reloadAt === undefined) throw new Error("expected the reload's load event to fire");

  // The reloaded page reconnects normally (its own hello is unmodified — the rewrite
  // only ever applied to the one hello that triggered the reload above), proving the
  // window ends up fully functional, not stuck.
  await expect(page.getByRole("status")).toHaveText(/connected/i, { timeout: 15_000 });

  // Guards against a vacuous pass: if the observer never attached, `events` would stay
  // empty and the filter below would trivially find nothing to complain about.
  expect(events.length).toBeGreaterThan(0);
  const beforeUnload = events.filter((e) => e.t < reloadAt);
  expect(beforeUnload.length).toBeGreaterThan(0);
  const flashed = beforeUnload.filter((e) => !e.mismatchHidden || e.appHidden);
  expect(flashed).toEqual([]);
});

test("an open pop-out reader holding a restart record reloads on its first reconnect, keeping its document, while an ordinary reconnect before the record does not reload it (REQ-10, edge case 10)", async ({
  page,
  daemon,
}) => {
  // The pop-out (/doc.html) is its own window: it must reload onto the new dashboard after an
  // update restart as the dashboard window does. As in the mismatched-protocol test above the
  // restart record is armed with a synthetic `update` broadcast over a routed `/ws` (no real
  // apply), and the server side of the socket is closed to force the reconnect. The routed
  // handler is re-entered for every socket the pop-out opens, so the page-side senders are
  // re-pointed at the newest connection each time.
  const dir = await scratchDirectory();
  try {
    const docPath = join(await realpath(dir.path), "README.md");
    await writeFile(docPath, "# Popout restart doc\n\nReload marker body.\n");
    await page.goto(daemon.dashboardUrl);
    const session = await launchSession(page, daemon, { directory: dir.path, title: "popout-e9" });

    const wsRoute: {
      sendToPage: ((raw: string) => void) | null;
      closeServer: (() => Promise<void>) | null;
      connections: number;
    } = { sendToPage: null, closeServer: null, connections: 0 };
    await page.routeWebSocket("**/ws", (ws) => {
      wsRoute.connections += 1;
      wsRoute.sendToPage = (raw) => ws.send(raw);
      const server = ws.connectToServer();
      wsRoute.closeServer = () => server.close();
      server.onMessage((message) => ws.send(message));
    });

    await page.goto(
      `${daemon.baseURL}/doc.html?session=${session.id}&path=${encodeURIComponent(docPath)}`,
    );
    const host = page.locator("#reader-host");
    await expect(renderedBody(host)).toContainText("Reload marker body.", { timeout: 15_000 });
    await expect(readerStatusLine(host)).toBeHidden();
    await page.evaluate(() => {
      (window as unknown as { __e2eMarker?: string }).__e2eMarker = "before-restart";
    });
    const loadTimes: number[] = [];
    page.on("load", () => loadTimes.push(Date.now()));

    // An ordinary reconnect (no restart record held): the pop-out reconnects and stays put.
    if (!wsRoute.closeServer) throw new Error("expected the WS route to be active");
    const before = wsRoute.connections;
    await wsRoute.closeServer();
    await expect.poll(() => wsRoute.connections).toBe(before + 1);
    await expect(readerStatusLine(host)).toBeHidden();
    await settleFor(page, 1500);
    expect(loadTimes).toEqual([]);
    expect(
      await page.evaluate(() => (window as unknown as { __e2eMarker?: string }).__e2eMarker),
    ).toBe("before-restart");

    // Now the restart record: a synthetic `update` broadcast with apply.phase "restarting".
    if (!wsRoute.sendToPage || !wsRoute.closeServer) {
      throw new Error("expected the WS route to be active");
    }
    wsRoute.sendToPage(
      JSON.stringify({
        type: "update",
        update: {
          running: "0.1.0",
          install: "installer",
          remedy: null,
          canCheck: true,
          available: "0.2.0",
          checkedAt: null,
          installed: null,
          apply: { phase: "restarting", version: "0.2.0", error: null },
        },
      }),
    );
    const reloaded = page.waitForEvent("load", { timeout: 10_000 });
    await wsRoute.closeServer();
    await reloaded;
    expect(loadTimes.length).toBeGreaterThan(0);
    expect(
      await page.evaluate(() => (window as unknown as { __e2eMarker?: string }).__e2eMarker),
    ).toBeUndefined();

    // The reloaded pop-out reconnects and reopens the same document from its query.
    await expect(readerStatusLine(host)).toBeHidden({ timeout: 15_000 });
    await expect(renderedBody(host)).toContainText("Reload marker body.", { timeout: 15_000 });
    const url = new URL(page.url());
    expect(url.pathname).toBe("/doc.html");
    expect(url.searchParams.get("session")).toBe(String(session.id));
    expect(url.searchParams.get("path")).toBe(docPath);
  } finally {
    await dir.cleanup();
  }
});
