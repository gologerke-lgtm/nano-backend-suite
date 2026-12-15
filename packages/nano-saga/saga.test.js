const test = require("node:test");
const assert = require("node:assert/strict");
const { SagaOrchestrator } = require("./saga");

test("SagaOrchestrator rolls back completed steps in reverse LIFO order on failure", async () => {
  const log = [];
  const saga = new SagaOrchestrator()
    .addStep(
      "step-1",
      async () => { log.push("do-1"); },
      async () => { log.push("undo-1"); }
    )
    .addStep(
      "step-2",
      async () => { log.push("do-2"); },
      async () => { log.push("undo-2"); }
    )
    .addStep("step-3", async () => {
      log.push("do-3-fail");
      throw new Error("downstream failure");
    });

  const res = await saga.execute();
  assert.equal(res.status, "ROLLED_BACK");
  assert.equal(res.failedStep, "step-3");
  assert.deepEqual(log, ["do-1", "do-2", "do-3-fail", "undo-2", "undo-1"]);
});

test("SagaOrchestrator deduplicates repeated executions sharing an idempotencyKey", async () => {
  let executions = 0;
  const saga = new SagaOrchestrator().addStep("charge", async (ctx) => {
    executions += 1;
    return { charged: ctx.amount };
  });

  const first = await saga.execute({ amount: 250 }, { idempotencyKey: "idem-1" });
  const second = await saga.execute({ amount: 250 }, { idempotencyKey: "idem-1" });

  assert.equal(executions, 1);
  assert.equal(first.deduplicated, false);
  assert.equal(second.deduplicated, true);
  assert.equal(second.context.charged, 250);
});
