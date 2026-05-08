import { createEsbuildConfig } from '@yaos-git/toolkit/build';
import * as esbuild from 'esbuild';

const shared = createEsbuildConfig({
	entry: 'src/index.ts',
});

await esbuild.build({
	...shared,
	entryPoints: ['src/index.ts'],
	outfile: 'dist/index.js',
});
