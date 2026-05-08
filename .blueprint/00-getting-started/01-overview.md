# flow-lib Overview

**flow-lib** is a generator-powered, schema-first orchestration library designed to handle complex business logic without the nesting or callback hell.

## Key Highlights

- **Generator-Powered**: Uses JavaScript generators for readable, intuitive control flow.
- **Schema-First**: Built-in Zod validation ensures every step input is correct.
- **Immutable Context**: Every state mutation produces a new frozen context snapshot for predictability.
- **Event Lifecycle**: Powerful `.on()` hooks for global error recovery and state tracking.
