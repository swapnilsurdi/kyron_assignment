import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import obfuscatorPlugin from 'rollup-plugin-obfuscator';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
    plugins: [react()],
    base: '/', // For GitHub Pages, change to your repo name if not root: '/portfolio/'
    server: {
        port: 3000,
        open: true,
    },
    build: {
        outDir: 'build',
        sourcemap: false,
        rollupOptions: {
            plugins: [
                // Lightweight obfuscation for faster builds
                mode === 'production' && obfuscatorPlugin({
                    global: true,
                    options: {
                        // Minimal obfuscation - fast builds, still protects code
                        compact: true,
                        controlFlowFlattening: false, // DISABLED - major slowdown
                        deadCodeInjection: false, // DISABLED - adds build time
                        debugProtection: false, // DISABLED - not essential
                        disableConsoleOutput: true,
                        identifierNamesGenerator: 'hexadecimal',
                        log: false,
                        numbersToExpressions: false, // DISABLED - slow
                        renameGlobals: false,
                        selfDefending: false, // DISABLED - can break in some environments
                        stringArray: true, // Keep basic string obfuscation
                        stringArrayEncoding: [], // DISABLED encoding - faster
                        stringArrayThreshold: 0.5, // Reduced from 0.75
                        rotateStringArray: true,
                        shuffleStringArray: true,
                        splitStrings: false, // DISABLED - slow
                        transformObjectKeys: false, // DISABLED - adds overhead
                        unicodeEscapeSequence: false,
                    },
                }),
            ].filter(Boolean),
        },
    },
    esbuild: {
        loader: 'jsx',
        include: /src\/.*\.jsx?$/,
        exclude: [],
    },
    optimizeDeps: {
        esbuildOptions: {
            loader: {
                '.js': 'jsx',
            },
        },
    },
}));