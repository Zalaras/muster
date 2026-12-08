package claudecodetest

import (
	_ "embed"
	"encoding/json"
)

// Model is a model's id, the display name its status line carries, and its context window.
type Model struct {
	ID            string `json:"id"`
	DisplayName   string `json:"displayName"`
	ContextWindow int64  `json:"contextWindow"`
}

//go:embed testmodel.json
var testModelJSON []byte

//go:embed modelshapes.json
var modelShapesJSON []byte

// TestModel is the pinned cheap model: the one every real `claude` launch in tests, the
// canary and probes passes as --model, and the default model of every synthesised payload.
// testmodel.json is the only place it is written (kb:adr/process-test-model-pinned-in-one-file);
// a bump is an edit there, docs/runbooks/bump-test-model.md.
var TestModel = mustDecode[Model](testModelJSON)

type modelShapes struct {
	NoEffort Model  `json:"noEffort"`
	LongID   string `json:"longId"`
}

var shapes = mustDecode[modelShapes](modelShapesJSON)

// NoEffortModel is a model measured to post no effort key on any status line
// (kb:fact/effort-levels-per-model). It is a measured shape, not the test model, and does
// not move when the test model is bumped.
var NoEffortModel = shapes.NoEffort

// LongModelID is a real model id long enough that a header showing it whole proves the
// header never clips one. It does not move when the test model is bumped.
var LongModelID = shapes.LongID

func mustDecode[T any](raw []byte) T {
	var v T
	if err := json.Unmarshal(raw, &v); err != nil {
		panic("claudecodetest: " + err.Error())
	}
	return v
}
