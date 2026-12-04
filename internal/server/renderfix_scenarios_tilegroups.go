//go:build renderfix

package server

import (
	"context"
	"fmt"

	"github.com/Zalaras/muster/internal/claudecode"
	"github.com/Zalaras/muster/internal/claudecode/claudecodetest"
)

func init() {
	renderScenarios = append(renderScenarios,
		renderScenario{"tiles-groups", withPrefs(driveTilesGroups, tilesView)},
		renderScenario{"tiles-groups-3x2", withPrefs(driveTilesGroups, map[string]any{"view": "tiles", "density": "3x2"})},
		renderScenario{"tiles-over-limit", withPrefs(driveTilesOverLimit, tilesView)},
		renderScenario{"tiles-over-limit-3x2", withPrefs(driveTilesOverLimit, map[string]any{"view": "tiles", "density": "3x2"})},
		renderScenario{"hide-ended", withPrefs(driveTilesGroups, map[string]any{"view": "tiles", "hideEnded": true})},
		renderScenario{"hide-ended-focus", withPrefs(driveTilesGroups, map[string]any{"view": "focus", "hideEnded": true})},
		renderScenario{"hide-ended-focus-ended", withPrefs(driveAllEndedGroup, map[string]any{"view": "focus", "hideEnded": true})},
		renderScenario{"tiles-empty-group", withPrefs(driveEmptyGroup, tilesView)},
		renderScenario{"hide-ended-all-ended", withPrefs(driveAllEndedGroup, map[string]any{"view": "tiles", "hideEnded": true})},
		renderScenario{"hide-ended-all-ended-shown", withPrefs(driveAllEndedGroup, map[string]any{"view": "tiles", "hideEnded": false})},
	)
}

func driveTilesGroups(ctx context.Context, r *renderRig) error {
	alpha, err := r.alphaMembers(ctx)
	if err != nil {
		return err
	}
	bravo, err := r.bravoMembers(ctx)
	if err != nil {
		return err
	}
	charlie, err := r.charlieMembers(ctx)
	if err != nil {
		return err
	}
	for i, members := range [][]renderSession{alpha, bravo, charlie} {
		if _, err = r.createGroup(ctx, []string{"Alpha", "Bravo", "Charlie"}[i], members); err != nil {
			return err
		}
	}
	if _, err = r.idleSession(ctx, "loose-idle"); err != nil {
		return err
	}
	if _, err = r.endedTitled(ctx, "loose-ended"); err != nil {
		return err
	}
	return r.repoTickOnly(ctx, charlie[1].id)
}

func (r *renderRig) alphaMembers(ctx context.Context) ([]renderSession, error) {
	idle, err := r.idleSession(ctx, "alpha-idle")
	if err != nil {
		return nil, err
	}
	work, err := r.workingSession(ctx, "alpha-work")
	if err != nil {
		return nil, err
	}
	ended, err := r.endedTitled(ctx, "alpha-ended")
	if err != nil {
		return nil, err
	}
	return []renderSession{idle, work, ended}, nil
}

func (r *renderRig) bravoMembers(ctx context.Context) ([]renderSession, error) {
	need, err := r.blockedSession(ctx, "bravo-need")
	if err != nil {
		return nil, err
	}
	fail, err := r.workingSession(ctx, "bravo-fail")
	if err != nil {
		return nil, err
	}
	if err = r.hookStamped(ctx, claudecodetest.RawStopFailure("cs-bravo-fail", claudecodetest.StopFailureOpts{})); err != nil {
		return nil, err
	}
	ended, err := r.endedTitled(ctx, "bravo-ended")
	if err != nil {
		return nil, err
	}
	return []renderSession{need, fail, ended}, nil
}

func (r *renderRig) charlieMembers(ctx context.Context) ([]renderSession, error) {
	noted, err := r.idleSession(ctx, "charlie-noted")
	if err != nil {
		return nil, err
	}
	if err = r.setNote(ctx, noted, "Check the migration before merging"); err != nil {
		return nil, err
	}
	added, err := r.addedDirsMoved(ctx)
	if err != nil {
		return nil, err
	}
	effortDir, err := r.dir(ctx, "charlie-effort", "main")
	if err != nil {
		return nil, err
	}
	effort, err := r.bindWarnedSession(ctx, effortDir, "charlie-effort", "cs-charlie-effort")
	if err != nil {
		return nil, err
	}
	bypassDir, err := r.dir(ctx, "charlie-bypass", "main")
	if err != nil {
		return nil, err
	}
	bypass, err := r.launch(ctx, bypassDir, launchOpts{title: "charlie-bypass", permissionMode: claudecode.PermissionBypass})
	if err != nil {
		return nil, err
	}
	return []renderSession{noted, added, effort, bypass}, nil
}

func (r *renderRig) addedDirsMoved(ctx context.Context) (renderSession, error) {
	dir, err := r.dir(ctx, "charlie-added", "main")
	if err != nil {
		return renderSession{}, err
	}
	first, err := r.dir(ctx, "charlie-first", "main")
	if err != nil {
		return renderSession{}, err
	}
	second, err := r.dir(ctx, "charlie-second", "feature-x")
	if err != nil {
		return renderSession{}, err
	}
	s, err := r.bind(ctx, dir, "cs-charlie-added", renderModelSonnet, launchOpts{title: "charlie-added"})
	if err != nil {
		return s, err
	}
	if err = r.reportAddedDirs(ctx, s, "cs-charlie-added", dir, []string{first, second}); err != nil {
		return s, err
	}
	if err = r.hook(ctx, claudecodetest.EnvelopedHookInDirectory(int(s.id), s.pane, "UserPromptSubmit", "cs-charlie-added", first)); err != nil {
		return s, err
	}
	if err = r.hookStamped(ctx, claudecodetest.EnvelopedHookInDirectory(int(s.id), s.pane, "Stop", "cs-charlie-added", first)); err != nil {
		return s, err
	}
	return s, r.repoTick(ctx)
}

func driveTilesOverLimit(ctx context.Context, r *renderRig) error {
	var members []renderSession
	for i := 1; i <= 7; i++ {
		s, err := r.idleSession(ctx, fmt.Sprintf("over-%d", i))
		if err != nil {
			return err
		}
		members = append(members, s)
	}
	for i := 1; i <= 2; i++ {
		s, err := r.endedTitled(ctx, fmt.Sprintf("over-ended-%d", i))
		if err != nil {
			return err
		}
		members = append(members, s)
	}
	_, err := r.createGroup(ctx, "Crowd", members)
	return err
}

func driveAllEndedGroup(ctx context.Context, r *renderRig) error {
	var members []renderSession
	for _, title := range []string{"gone-1", "gone-2"} {
		s, err := r.endedTitled(ctx, title)
		if err != nil {
			return err
		}
		members = append(members, s)
	}
	_, err := r.createGroup(ctx, "Finished", members)
	return err
}

func driveEmptyGroup(ctx context.Context, r *renderRig) error {
	if _, err := r.idleSession(ctx, "loose-idle"); err != nil {
		return err
	}
	_, err := r.createGroup(ctx, "Empty", nil)
	return err
}
