/**
 * Cut in the Craft window, frameless (files/998, OneOS apps/craft/ui/lib/craft-mount.ts): this is `opencut.js`, the glue the window imports
 * (a fresh `?open=N` each open). `default({module_or_path})` gets the compiled `opencut_bg.wasm`; the app bundle instantiates it on its first
 * import (its modules call the wasm at top level), so it is imported only once the module is held, with this open's query (a fresh app each
 * open: HostMode is one a module). `stop()` unmounts it.
 */
let unmount: (() => void) | null = null;
let stopped = false;

export default async function init({ module_or_path }: { module_or_path: WebAssembly.Module }): Promise<void> {
	if (!(module_or_path instanceof WebAssembly.Module)) throw new Error("cut: the host gave no compiled wasm module");
	(globalThis as { __cutWasmModule?: WebAssembly.Module }).__cutWasmModule = module_or_path;
	const app = await import(/* @vite-ignore */ new URL(`./opencut_app.js${new URL(import.meta.url).search}`, import.meta.url).href);
	if (stopped) return;
	const host = document.getElementById("cut_root");
	if (!host) throw new Error("cut: the window made no #cut_root");
	unmount = app.mount(host);
}

export function stop(): void {
	stopped = true;
	unmount?.();
	unmount = null;
}
