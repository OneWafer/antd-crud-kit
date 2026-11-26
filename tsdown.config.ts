import { defineConfig } from 'tsdown'

export default defineConfig({
	entry: ['src/index.ts'],
	format: ['esm', 'cjs'],
	platform: 'neutral',
	dts: true,
	copy: [{ from: 'src/style.css', to: 'dist' }],
	exports: {
		customExports: exports => ({
			...exports,
			'.': {
				import: { types: './dist/index.d.ts', default: './dist/index.js' },
				require: { types: './dist/index.d.cts', default: './dist/index.cjs' }
			},
			'./style.css': './dist/style.css'
		})
	}
})
