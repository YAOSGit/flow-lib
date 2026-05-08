# Core Engine

`flow-lib` treats workflows as a Directed Graph of Validated Transitions.

## Key Modules

- **FlowBuilder**: A fluent API for defining steps and global handlers.
- **FlowRunner**: Orchestrates the generator execution and signal handling.
- **StepRegistry**: Stores and resolves step names to actions and schemas.
- **StepResolver**: Handles the logic behind `next()`, `jump()`, and `back()` calls.
