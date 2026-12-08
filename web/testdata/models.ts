// Model samples for every web test, read from the one place each is written
// (kb:adr/process-test-model-pinned-in-one-file). Never write a model id out in a test.
import testModel from "../../internal/claudecode/claudecodetest/testmodel.json" with { type: "json" };
import shapes from "../../internal/claudecode/claudecodetest/modelshapes.json" with { type: "json" };

/** The pinned test model: the default model of every synthesised payload. */
export const TEST_MODEL: { id: string; displayName: string; contextWindow: number } = testModel;

/**
 * A model measured to post no effort key on any status line (kb:fact/effort-levels-per-model).
 * A measured shape, not the test model: it does not move when the test model is bumped.
 */
export const NO_EFFORT_MODEL: { id: string; displayName: string } = {
  id: shapes.noEffort.id,
  displayName: shapes.noEffort.displayName,
};

/** A real model id long enough that a header showing it whole proves it never clips one. */
export const LONG_MODEL_ID: string = shapes.longId;
