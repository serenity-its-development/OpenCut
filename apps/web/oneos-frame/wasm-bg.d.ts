// The bundler-target glue wasm-shim.ts instantiates: the same exports as opencut-wasm, plus the two wasm-bindgen hooks it calls.
declare module "opencut-wasm/opencut_wasm_bg.js" {
	export * from "opencut-wasm";
	export function __wbg_set_wasm(exports: WebAssembly.Exports): void;
}
