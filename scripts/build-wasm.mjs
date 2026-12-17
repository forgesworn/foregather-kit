import { execFileSync } from 'node:child_process';
import { mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const cwd = { cwd: root, stdio: 'inherit' };
execFileSync('cargo', ['build', '--locked', '-p', 'foregather-wasm', '--release', '--target', 'wasm32-unknown-unknown'], cwd);
mkdirSync(`${root}/packages/browser/dist`, { recursive: true });
execFileSync('wasm-bindgen', ['--target', 'web', '--out-dir', 'packages/browser/dist', '--out-name', 'foregather_wasm', 'target/wasm32-unknown-unknown/release/foregather_wasm.wasm'], cwd);
execFileSync('cargo', ['build', '--locked', '-p', 'foregather-wasm', '--no-default-features', '--release', '--target', 'wasm32-unknown-unknown'], cwd);
execFileSync('wasm-bindgen', ['--target', 'web', '--out-dir', 'packages/browser/dist', '--out-name', 'foregather_stored', 'target/wasm32-unknown-unknown/release/foregather_wasm.wasm'], cwd);
for (const name of ['index.mjs', 'index.d.ts', 'stored.mjs', 'stored.d.ts', 'stored-api.mjs', 'resolver.mjs', 'transport.mjs', 'flow.mjs', 'handoff.mjs', 'qr.d.ts']) copyFileSync(`${root}/packages/browser/src/${name}`, `${root}/packages/browser/dist/${name}`);
// Keep the optional QR subpath self-contained and its WASM beside the worker entry.
const output = `${root}/packages/browser/dist`;
for (const old of ['jsqr.mjs', 'qrcodegen.mjs']) rmSync(`${output}/${old}`, {force:true});
await build({
  entryPoints: [`${root}/packages/browser/src/qr.mjs`], outfile: `${output}/qr.mjs`,
  bundle: true, format: 'esm', target: 'es2022', external: ['./handoff.mjs'],
});
copyFileSync(fileURLToPath(import.meta.resolve('@forgesworn/qr/qr.wasm')), `${output}/qr.wasm`);
copyFileSync(`${root}/LICENSE`, `${root}/packages/browser/LICENSE`);
execFileSync('python3', ['scripts/generate-licenses.py'], cwd);
