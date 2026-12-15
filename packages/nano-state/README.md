# NanoState — Zero-Dependency Node.js Finite State Machine & Statechart Engine

A deterministic Finite State Machine (FSM) library in pure Node.js featuring declarative state graphs, conditional transition guards, context reducers, `onEntry`/`onExit` lifecycle hooks, and transition audit trails.

## Architecture & Modules
- **State Machine Engine (`state.js`)**: `NanoStateMachine` supporting `can()` pre-flight guard checks, atomic `send()` state transitions, lifecycle hooks, and transition history.
- **Automated Regression Suite (`state.test.js`)**: `node:test` verification covering hook execution order (`onExit` -> `action` -> `onEntry`), guard rejection, and state invariants.
