# Quick Start

Get your first workflow running with `flow-lib`.

## Installation

```bash
npm install @yaos-git/flow-lib
```

## First Workflow

1. **Define Flow**:
   ```typescript
   import { createFlow, z } from '@yaos-git/flow';
   const flow = createFlow({ count: 0 })
     .step('start', function* (_, { step }) {
       yield step.next(10);
     });
   ```

2. **Run Flow**:
   ```typescript
   const result = await flow.run();
   ```

3. **Enjoy Results**: Check your `result.data` for the output.
