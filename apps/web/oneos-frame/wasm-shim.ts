// `opencut-wasm` in the frame build: the bundler-target glue, instantiated from the module the Craft window compiled (entry.ts), before
// any importer runs (top-level await). Replaces opencut_wasm.js, which imports the .wasm as an ES module (no browser does).
import * as bg from "opencut-wasm/opencut_wasm_bg.js";

const module = (globalThis as { __cutWasmModule?: WebAssembly.Module }).__cutWasmModule;
if (!module) throw new Error("cut: opencut_app.js was imported before opencut.js was given the wasm");
const instance = await WebAssembly.instantiate(module, { "./opencut_wasm_bg.js": bg as unknown as WebAssembly.ModuleImports });
bg.__wbg_set_wasm(instance.exports);
(instance.exports.__wbindgen_start as () => void)();

export * from "opencut-wasm/opencut_wasm_bg.js";
