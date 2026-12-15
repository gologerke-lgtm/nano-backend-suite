const test = require("node:test");
const assert = require("node:assert/strict");
const { NanoStateMachine } = require("./state");

test("NanoStateMachine enforces transition guards, entry/exit hooks, and context mutations", () => {
  const trace = [];
  const fsm = new NanoStateMachine({
    initial: "IDLE",
    context: { attempts: 0 },
    states: {
      IDLE: {
        onExit: () => trace.push("exit:IDLE"),
        on: {
          START: {
            target: "RUNNING",
            guard: (ctx) => ctx.attempts < 2,
            action: (ctx) => {
              ctx.attempts += 1;
              trace.push("action:START");
            },
          },
        },
      },
      RUNNING: {
        onEntry: () => trace.push("entry:RUNNING"),
        on: { STOP: "IDLE" },
      },
    },
  });

  assert.equal(fsm.can("START"), true);
  fsm.send("START");
  assert.equal(fsm.current, "RUNNING");
  assert.deepEqual(trace, ["exit:IDLE", "action:START", "entry:RUNNING"]);

  fsm.send("STOP");
  fsm.send("START");
  fsm.send("STOP");

  // 3rd START blocked by guard (attempts === 2)
  assert.equal(fsm.can("START"), false);
  assert.throws(() => fsm.send("START"), /Guard rejected/);
});
