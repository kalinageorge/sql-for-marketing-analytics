duckdb-browser.mjs bundles @duckdb/duckdb-wasm 1.32.0 (MIT, https://github.com/duckdb/duckdb-wasm)
with apache-arrow (Apache-2.0, see apache-arrow-LICENSE.txt).
The DuckDB WebAssembly engine and worker load from cdn.jsdelivr.net at runtime (the .wasm is ~34 MB, over Cloudflare Pages' 25 MiB file limit).
Rebuild: npx esbuild node_modules/@duckdb/duckdb-wasm/dist/duckdb-browser.mjs --bundle --format=esm --minify --outfile=vendor/duckdb-browser.mjs
