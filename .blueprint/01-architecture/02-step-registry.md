# Step Registry

The registry is the heart of `flow-lib`, mapping strings to actions.

- **Dynamic Resolution**: Steps can be added dynamically before a run.
- **Input Validation**: Leverages Zod for compile-time and runtime safety.
- **Middleware**: Ability to intercept step execution via global handlers.
