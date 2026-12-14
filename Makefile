.DEFAULT_GOAL := help
SHELL := /bin/bash

BIN     := bin/musterd
PKG     := ./...
# The machine-wide gate lock (tools/gatelock): a Playwright sweep needs the machine to itself,
# unit-test runs may overlap each other but never a sweep (kb:lesson/concurrent-e2e-across-worktrees-goes-red).
# A busy lock waits (default 240 s), naming its holder; nested calls under a holder no-op.
# Built, never `go run`: go run exits 1 for any non-zero program exit, which would mask the
# child's code and the tool's own 75 (busy).
GATELOCK := bin/gatelock
$(GATELOCK): $(wildcard tools/gatelock/*.go)
	go build -o $@ ./tools/gatelock
VERSION := $(shell git describe --tags --always --dirty 2>/dev/null || echo dev)

.PHONY: help
help: ## List targets
	@grep -hE '^[a-zA-Z0-9_-]+:.*?## ' $(MAKEFILE_LIST) \
		| awk 'BEGIN{FS=":.*?## "}{printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}'

.PHONY: build
build: ## Build the daemon into ./bin/musterd
	go build -ldflags "-X main.version=$(VERSION)" -o $(BIN) ./cmd/musterd

# -parallel 4: tests run t.Parallel() by default; at GOMAXPROCS per package across packages the
# real-subprocess tests miss their wall-clock bounds (measured 2026-12-12: 4 failures uncapped, green at 4).
# test-race keeps the old serial-in-package run (-parallel 1): under -race even 4 missed bounds.
.PHONY: test
test: $(GATELOCK) ## Run unit tests (uncached — every gate must be a fresh run; shared gate lock)
	$(GATELOCK) run --shared -- go test -count=1 -parallel 4 $(PKG)

.PHONY: test-race
test-race: $(GATELOCK) ## Unit tests under the race detector (~161 s vs ~94 s plain, measured 2026-09-26) — Final Validation runs this once per run; cycle gates and testers run the fast one
	$(GATELOCK) run --shared -- go test -race -count=1 -parallel 1 $(PKG)

.PHONY: lint
lint: ## Run golangci-lint
	golangci-lint run

.PHONY: fmt
fmt: ## Format Go sources
	golangci-lint fmt

.PHONY: tidy
tidy: ## Tidy go.mod/go.sum
	go mod tidy

.PHONY: web
web: ## Frontend dev server
	cd web && npm run dev

.PHONY: web-build
web-build: ## Build the frontend into internal/webui/assets (embedded into the binary)
	cd web && npm run -s build

.PHONY: web-test
web-test: ## Frontend unit tests (Vitest)
	cd web && npm -s test

.PHONY: web-lint
web-lint: ## Biome lint + format check over web/src, web/e2e and web/scripts, then shape-lint (no test spells out a whole shared wire shape) and unit-lint (no real-time sleep in a Vitest file; fails on a hand-built DOM stand-in)
	cd web && npm run -s lint

.PHONY: web-fmt
web-fmt: ## Apply Biome's formatting and safe fixes to web/ (the write half of web-lint)
	cd web && npm run -s lint:fix

.PHONY: contrast
contrast: ## Contrast/hue/literal gate over web/src/style.css (REQ-4, plan new-ui-design-colors)
	cd web && npm run -s contrast

.PHONY: e2e-lint
e2e-lint: ## Mechanical checks on web/e2e (fixtures only from helpers/fixtures.ts, no fixed sleeps)
	cd web && npm run -s e2e:lint

# e2e and e2e-soak take the exclusive gate lock around the build AND the sweep, so a build
# never rewrites the served bundle under a neighbour's run (kb:lesson/concurrent-build-invalidates-running-e2e).
# Order inside is load-bearing: web-build must produce fresh internal/webui/assets before
# build compiles them into the binary via go:embed, or the E2E-embedded spec (embedded.spec.ts)
# runs against stale assets (plan embed-dashboard Edge Case 3/8 — this repo never runs
# make -j, so make's serial default is what makes this ordering hold).
# SPECS narrows the run to those files (paths as Playwright takes them from web/); the pipeline's
# gates pass the plan's scope every cycle and run the bare suite once at Final Validation
# (kb:adr/process-e2e-full-sweep-once-after-approval).
SPECS ?=
# The suite's bin/musterd must be a dev build (update.spec, shell.spec): on a commit that is exactly
# a release tag `git describe` prints a bare release version, so the suffix keeps it dev-shaped.
E2E_VERSION := $(VERSION)-e2e
.PHONY: e2e
e2e: $(GATELOCK) ## Playwright E2E suite under the exclusive gate lock (builds first; runs e2e-lint via npm run e2e; SPECS='e2e/a.spec.ts e2e/b.spec.ts' narrows it to those files)
	$(GATELOCK) run --exclusive -- $(MAKE) web-build build e2e-run SPECS='$(SPECS)' VERSION='$(E2E_VERSION)'

.PHONY: e2e-run
e2e-run: ## The Playwright sweep alone, no build (make e2e runs this under the lock; globalSetup no-ops the nested lock; honours SPECS)
	cd web && npm run -s e2e -- $(SPECS)

# Proof for a flake fix, not a retry: every repetition must be green (retries stay 0 in
# playwright.config.ts). --repeat-each makes each repetition its own test entry, so copies
# of the same test run concurrently across the 4 workers — the load that widens races —
# each on its own scratch daemon. Usage: make e2e-soak SPEC=terminal.spec.ts N=20 [GREP='<title>']
N ?= 10
.PHONY: e2e-soak
e2e-soak: $(GATELOCK) ## Repeat one spec file N times in parallel to prove a flake fix (SPEC=<file>.spec.ts, N=10, GREP=<title> narrows to matching tests)
	@test -n "$(SPEC)" || { echo "usage: make e2e-soak SPEC=<file>.spec.ts [N=10] [GREP='<title>']"; exit 2; }
	$(GATELOCK) run --exclusive -- $(MAKE) web-build build e2e-soak-run SPEC=$(SPEC) N=$(N) GREP='$(GREP)' VERSION='$(E2E_VERSION)'

.PHONY: e2e-soak-run
e2e-soak-run: ## The soak alone, no build (make e2e-soak runs this under the lock)
	cd web && npm run -s e2e -- $(SPEC) --repeat-each=$(N) $(if $(GREP),-g '$(GREP)')

.PHONY: e2e-fixture-leak-check
e2e-fixture-leak-check: ## Self-test: a failed ScratchDaemon.start() leaves no process, tmux server or tmpdir behind (REQ-4/W1/W3, plan post-worktree-spike-issues)
	cd web && npm run -s e2e:fixture-leak-check

.PHONY: run
run: build web-build ## Run musterd against the real data dir, serving the disk override so the frontend dev loop needs no Go relink
	./$(BIN) -web-dist internal/webui/assets

.PHONY: canary
canary: $(GATELOCK) ## Drive the real claude (10 haiku turns incl. resume and the plugin runs + zero-token unauth/fail-server/model/live checks), assert every field Muster depends on, then extend the verified range on a green run outside it; MUSTER_CANARY_OFFLINE=1 = compile + classify + static binary check only. Exclusive gate lock: a sweep beside it is the same hazard
	@# Pin the resolved, versioned claude binary for the whole run and for bump, so an
	@# auto-update mid-run can neither switch the binary under later steps nor get recorded.
	bin="$$(command -v claude)" && bin="$$(realpath "$$bin")" && echo "canary: pinned $$bin" && \
	  MUSTER_CANARY_CLAUDE_BIN="$$bin" $(GATELOCK) run --exclusive -- go test -tags=canary -count=1 -timeout 30m -v ./test/canary/... && \
	  go run ./tools/versions bump -claude-bin "$$bin"

.PHONY: test-model
test-model: ## Print the pinned test model id every real claude launch in tests, the canary and probes passes as --model (one file: internal/claudecode/claudecodetest/testmodel.json)
	@python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["id"])' internal/claudecode/claudecodetest/testmodel.json

.PHONY: check-model-literals
check-model-literals: ## Fail naming any Haiku model id or display name written outside the test model and shape files, history and the allowlist (run by make check)
	scripts/check-model-literals.sh

.PHONY: gen-versions
gen-versions: ## Regenerate the Claude Code version-range fragments in README.md and docs/claude-code-versions.md
	go run ./tools/versions gen

.PHONY: check-versions
check-versions: ## Fail if any Claude Code version-range fragment is stale (run by make check)
	go run ./tools/versions check

.PHONY: gen-kb
gen-kb: ## Regenerate the knowledge-base index files, per-feature contract slices, .claude/rules/*.md and CLAUDE.md kb fragments from record frontmatter
	go tool kb gen

.PHONY: check-kb
check-kb: ## Fail on a malformed record, an unresolved kb: citation, a dead cited path/make target/flag, an unregistered feature, a stale or hand-edited generated kb file, or a budget breach (run by make check)
	go tool kb check

.PHONY: refs
refs: ## Every repo path, make target and musterd flag cited in docs or comments must exist (check-kb runs the same pass; this prints the ignored-by-design lines too)
	go tool kb refs --all

.PHONY: size-warn
size-warn: ## Warn-only: long functions (funlen), duplicated blocks (dupl) and files over 500 lines, whole tree; never fails (the gates run it scoped to the branch)
	.claude/skills/orchestrate/scripts/size-warn.sh

# Render tests (kb:adr/process-render-fixtures-generated-from-daemon): the built dashboard in
# Chromium with no daemon, fed fixtures tools/renderfix records from the real server code.
# Shared gate lock: nothing here spawns a daemon or tmux, so a sweep beside it is no hazard.
.PHONY: test-cost
test-cost: ## Print-only: tests per tier on this branch vs main, declarations added/removed, and the 10 slowest tests in the latest Playwright reports (gates run it after the e2e sweep)
	python3 .claude/skills/orchestrate/scripts/test-cost.py

.PHONY: gen-render-fixtures
gen-render-fixtures: ## Regenerate web/render/fixtures/*.json from the daemon code (writes only what changed)
	go run -tags renderfix ./tools/renderfix gen

.PHONY: check-render-fixtures
check-render-fixtures: ## Fail naming any render fixture the daemon would now generate differently (run by make check)
	go run -tags renderfix ./tools/renderfix check

.PHONY: render-lint
render-lint: ## Mechanical checks on web/render
	cd web && npm run -s render:lint

.PHONY: render-test
render-test: $(GATELOCK) ## Render tests under the exclusive gate lock (builds the web first; no daemon)
	$(GATELOCK) run --exclusive -- $(MAKE) web-build render-test-run

.PHONY: render-test-run
render-test-run: ## The render tests alone, no build (make render-test runs this under the lock)
	cd web && npm run -s render-test

.PHONY: check
check: lint test web-lint web-test contrast e2e-lint render-lint check-versions check-model-literals check-render-fixtures check-kb hooks-test ## Lint + test + web-lint + web-test + contrast + e2e-lint + render-lint + check-versions + check-model-literals + check-render-fixtures + check-kb (which covers refs) + hooks-test

# The members of check that share no port, socket or lock run together under -j; test and
# check-render-fixtures follow (test holds the shared gate lock; renderfix drives the server
# in process). Same verdict as check, shorter wall-clock (kb:adr/process-cycle-gates-affected-only).
.PHONY: check-fast
check-fast: ## check with its independent members in parallel (make -j), then test and check-render-fixtures
	$(MAKE) -j4 lint web-lint web-test contrast e2e-lint render-lint check-versions check-model-literals check-kb hooks-test
	$(MAKE) test check-render-fixtures

.PHONY: hooks-test
hooks-test: ## Unit tests for the Claude Code hooks (PreToolUse guard), orch-state.py review filtering, gates.sh's ledger and gate order, the run-log, doc, hand-back, criterion and decision checks, the hand-back hook, the plan impact report and structure checks and the prototype feedback receiver
	python3 .claude/hooks/pretool_guard_test.py && python3 .claude/skills/orchestrate/scripts/orch_state_test.py && python3 .claude/skills/orchestrate/scripts/gates_test.py && python3 .claude/skills/orchestrate/scripts/log_check_test.py && python3 .claude/skills/orchestrate/scripts/doc_checks_test.py && python3 .claude/skills/orchestrate/scripts/handback_checks_test.py && python3 .claude/skills/orchestrate/scripts/xfeat_imports_test.py && python3 .claude/skills/orchestrate/scripts/subagent_stop_hook_test.py && python3 .claude/skills/orchestrate/scripts/criteria_check_test.py && python3 .claude/skills/orchestrate/scripts/decision_check_test.py && python3 .claude/skills/plan-work/scripts/plan_impact_test.py && python3 .claude/skills/plan-work/scripts/plan_proof_test.py && python3 .claude/skills/proto/feedback_server_test.py

# Pipeline worktrees (kb:adr/process-session-enters-worktree-in-place): every /orchestrate run
# lives in ../<repo>-<plan> on plan/<plan>, created here before the session starts; the primary
# stays on main for /land. scripts/worktree.sh holds the logic and its refusals.
BASE ?= main
KIND ?= plan
.PHONY: worktree
worktree: ## Create ../<repo>-$(NAME) on plan/$(NAME) from $(BASE), carry the planning edits, copy local files, build (NAME=<plan>); KIND=proto makes a throwaway ../<repo>-proto-$(NAME) on proto/$(NAME)
	@test -n "$(NAME)" || { echo "usage: make worktree NAME=<plan> [BASE=main] [KIND=proto]"; exit 2; }
	KIND="$(KIND)" scripts/worktree.sh add "$(NAME)" "$(BASE)"

.PHONY: worktree-setup
worktree-setup: ## In a worktree: copy the gitignored local files from the primary (settings.local.json, node_modules, captures, .env) and build
	scripts/worktree.sh setup

.PHONY: worktree-rm
worktree-rm: ## Remove ../<repo>-$(NAME); refuses a dirty tree, unlanded content or a live session unless FORCE=1; never deletes the branch — except KIND=proto, which drops the prototype's tree and branch together
	@test -n "$(NAME)" || { echo "usage: make worktree-rm NAME=<plan> [FORCE=1] [KIND=proto]"; exit 2; }
	KIND="$(KIND)" scripts/worktree.sh rm "$(NAME)"

# A prototype's daemon (kb:adr/process-prototype-first-track) never shares the developer's data
# dir, tmux server, port or browser cookie, and takes its sessions with it when it stops. Its port
# pair is derived from the prototype's name, so several prototypes run beside each other and beside
# the developer's own Muster. Its dashboard is opened at <name>.localhost (`make proto-url`), a host
# of its own, so its browser cookies never meet those of a musterd from before the auth cookie was
# named by port (kb:adr/connection-auth-cookie-named-by-port); proto-run rewrites every
# http://127.0.0.1 link musterd prints to that host. The filter ignores INT, TERM and HUP, so it
# outlives musterd and musterd's shutdown output always has a reader. Its built pages carry the
# click-to-feedback overlay, added after every dashboard build here and nowhere else, and a
# receiver on PROTO_FEEDBACK_PORT writes what the developer sends to the prototype's plan folder.
PROTO_NAME ?= $(patsubst proto/%,%,$(shell git symbolic-ref --short -q HEAD))
PROTO_PORT ?= $(shell printf '%s' '$(PROTO_NAME)' | cksum | awk '{print 28800 + ($$1 % 500) * 2}')
PROTO_FEEDBACK_PORT ?= $(shell echo $$(( $(PROTO_PORT) + 1 )))
PROTO_HOST ?= $(shell printf '%s' '$(PROTO_NAME)' | tr '[:upper:]' '[:lower:]').localhost
PROTO_FEEDBACK := .claude/skills/proto/feedback-server.py
.PHONY: proto-branch proto-web proto-run proto-url proto-stop
proto-stop: proto-branch ## In a proto/<name> tree only: stop this prototype's musterd (SIGTERM, which kills its sessions and ends the feedback receiver) and fail if a tmux session survived
	@n="$(PROTO_NAME)"; \
	pid="$$(pgrep -f "^\./$(BIN) .*-tmux-socket muster-proto-$$n -port")"; \
	if [ -z "$$pid" ]; then echo "proto-stop: no prototype musterd for $$n is running"; else \
	  kill -TERM $$pid; for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do kill -0 $$pid 2>/dev/null || break; sleep 0.5; done; \
	  kill -0 $$pid 2>/dev/null && { echo "proto-stop: musterd $$pid did not exit"; exit 1; }; echo "proto-stop: stopped musterd $$pid"; fi; \
	if tmux -L "muster-proto-$$n" ls >/dev/null 2>&1; then echo "proto-stop: sessions survived on tmux socket muster-proto-$$n — kill them: tmux -L muster-proto-$$n kill-server"; exit 1; fi

proto-branch:
	@case "$$(git symbolic-ref --short -q HEAD)" in proto/*) ;; *) echo "proto: this checkout is not on a proto/ branch (make worktree NAME=<name> KIND=proto)"; exit 2 ;; esac

proto-web: proto-branch web-build ## In a proto/<name> tree only: build the dashboard and add the click-to-feedback overlay to the built pages
	@python3 $(PROTO_FEEDBACK) inject --port $(PROTO_FEEDBACK_PORT) internal/webui/assets/*.html

proto-run: proto-branch build proto-web ## In a proto/<name> tree only: run the prototype musterd on its own data dir (.proto-data), tmux socket and port (derived from the name; PROTO_PORT=<n> overrides) with the feedback receiver beside it, killing its sessions on exit; open it at the URL `make proto-url` prints
	@python3 $(PROTO_FEEDBACK) serve --port $(PROTO_FEEDBACK_PORT) --dashboard-port $(PROTO_PORT) --dashboard-host $(PROTO_HOST) --out "plans/$(PROTO_NAME)/prototype-feedback.jsonl" --state-dir .proto-data & fb=$$!; \
	trap 'kill $$fb 2>/dev/null' EXIT; \
	set -o pipefail; ./$(BIN) -web-dist internal/webui/assets -data-dir "$(CURDIR)/.proto-data" -tmux-socket "muster-proto-$(PROTO_NAME)" -port $(PROTO_PORT) -on-exit kill -open=false 2>&1 | { trap '' INT TERM HUP; sed -l 's#http://127\.0\.0\.1#http://$(PROTO_HOST)#g'; }

proto-url: proto-branch ## In a proto/<name> tree only: print the prototype's dashboard URL at its own host, <name>.localhost — the address to open it at
	@test -f .proto-data/tokens.json || { echo "proto-url: no .proto-data/tokens.json — start the prototype first (make proto-run)"; exit 1; }
	@python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))["dashboardUrl"].replace("127.0.0.1", sys.argv[2], 1))' .proto-data/tokens.json $(PROTO_HOST)

.PHONY: worktrees
worktrees: ## List every worktree (branch, ahead, landed, dirty) and which plan branches touch the same files
	scripts/worktree.sh list

.PHONY: runs
runs: ## Live page of every /orchestrate run and /fix sweep across the worktrees, read from their state files (ARGS="-stale 45m" etc.)
	go run ./tools/runs -open $(ARGS)

# The plugin's evals (kb:adr/process-plugin-evals-may-use-sonnet-and-opus): developer-run only,
# never a member of check or a gate — every case is a real `claude -p` on the subscription.
# The daemon is a throwaway built with the last release's version string, since a dev build
# has no update check.
EVAL_VERSION := $(shell git describe --tags --abbrev=0 2>/dev/null || echo v0.0.1)
.PHONY: plugin-eval
plugin-eval: $(GATELOCK) ## Run the Muster plugin's evals on real Claude against a throwaway daemon and write plans/muster-plugin/results.md (developer-run; ARGS="-suite trigger -case fire-1 -models claude-opus-5-5 -repeat 3")
	go build -ldflags "-X main.version=$(EVAL_VERSION)" -o bin/plugin-eval-musterd ./cmd/musterd
	go build -o bin/plugin-eval ./tools/plugin-eval
	$(GATELOCK) run --shared --wait 30m -- bin/plugin-eval run $(ARGS)

# /fix sweeps (kb:adr/process-fix-sweep-fresh-process-per-batch): each batch is a fresh
# `claude -p "/fix-batch <sweep> <n>"` in its own worktree; the loop lands completed batches on
# local main and ticks their entries. Nothing here pushes — /land --sweep does.
PARALLEL ?= 1
.PHONY: sweep
sweep: ## Run the pending batches of plans/$(NAME)/sweep.json, $(PARALLEL) at a time, landing each on local main (NAME=<sweep>)
	@test -n "$(NAME)" || { echo "usage: make sweep NAME=<sweep> [PARALLEL=1]"; exit 2; }
	python3 scripts/sweep.py start "$(NAME)" --parallel "$(PARALLEL)"

.PHONY: sweep-resume
sweep-resume: ## Re-run the failed batches of a sweep (NAME=<sweep>)
	@test -n "$(NAME)" || { echo "usage: make sweep-resume NAME=<sweep> [PARALLEL=1]"; exit 2; }
	python3 scripts/sweep.py resume "$(NAME)" --parallel "$(PARALLEL)"

.PHONY: sweep-status
sweep-status: ## One line per batch of a sweep (NAME=<sweep>)
	@test -n "$(NAME)" || { echo "usage: make sweep-status NAME=<sweep>"; exit 2; }
	python3 scripts/sweep.py status "$(NAME)"

.PHONY: hooks
hooks: ## Arm the commit-msg + pre-commit guards (.githooks/) and the blame-ignore list for this clone — docs/conventions.md § Commits
	git config core.hooksPath .githooks
	git config blame.ignoreRevsFile .git-blame-ignore-revs

# Wraps scripts/install.sh, which is also the curl | sh front door (README.md § Install),
# so the arch resolution, temp dir, tar member-select, SHA-256 check and shadow warning
# exist in exactly one place. MUSTER_BIN_DIR and MUSTER_VERSION pass through to it.
.PHONY: install
install: ## Install the latest released musterd into ~/.local/bin (MUSTER_BIN_DIR overrides)
	@sh scripts/install.sh

.PHONY: release-check
release-check: ## Validate .goreleaser.yaml and build a local snapshot release into ./dist
	goreleaser check
	# --skip=sign: a local snapshot has no MINISIGN_KEY_FILE/MINISIGN_PASSWORD (those are
	# CI secrets, plan auto-update, 2026-09-10) — signing only ever runs in release.yml.
	goreleaser release --snapshot --clean --skip=sign

.PHONY: clean
clean: ## Remove build output (preserves internal/webui/assets/.gitkeep so a post-clean build still embeds)
	# Historic: web/dist is pre-embed-dashboard's Vite output dir; stale checkouts may still have one.
	rm -rf bin web/dist dist
	find internal/webui/assets -mindepth 1 ! -name .gitkeep -delete
