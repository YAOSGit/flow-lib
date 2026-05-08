# Advanced Control Flow

Go beyond linear steps with `flow-lib`'s powerful jump system.

## Subroutines (CALL/BACK)

- **Jump Global**: Call a global step that acts as a subroutine.
- **Back Injection**: Use `yield step.back(data)` to return results to the caller.
- **Recursive Protection**: Built-in stack management prevents infinite loops.

## GOTO Jumps

Jump to any named step in the registry to handle dynamic branching and recovery.
```typescript
yield step.jump('recovery_logic', error_data);
```
