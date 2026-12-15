/**
 * `opencut_app.js`: Cut's host page (src/app/oneos/page.tsx) mounted in a SHADOW ROOT of the window's #cut_root, so Cut's Tailwind styles
 * never reach the Craft window's own chrome (coordinator 2026-12-15 14:48). The CSS is compiled by build.mjs and injected as text (the
 * window's CSP allows inline styles, no stylesheet URL); `@property` rules do nothing inside a shadow root, so they go on the document.
 * Radix portals land in the shadow root (stubs/portal.tsx reads __cutPortalRoot).
 */
import "./wasm-shim";
import { createRoot } from "react-dom/client";
import OneOSHostEditor from "@/app/oneos/page";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

declare const __CUT_CSS__: string;
declare const __CUT_PROPERTIES__: string;

export function mount(host: HTMLElement): () => void {
	const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
	shadow.replaceChildren();
	const style = document.createElement("style");
	style.textContent = __CUT_CSS__;
	const properties = document.createElement("style");
	properties.textContent = __CUT_PROPERTIES__;
	document.head.append(properties);
	const dark = matchMedia("(prefers-color-scheme: dark)").matches;
	const root = document.createElement("div");
	root.className = `${dark ? "dark " : ""}bg-background text-foreground font-sans antialiased`;
	root.style.cssText = "position:absolute;inset:0;overflow:hidden";
	shadow.append(style, root);
	(globalThis as { __cutPortalRoot?: HTMLElement }).__cutPortalRoot = root;
	const react = createRoot(root);
	react.render(
		<TooltipProvider>
			<Toaster />
			<OneOSHostEditor />
		</TooltipProvider>,
	);
	return () => {
		react.unmount();
		properties.remove();
		shadow.replaceChildren();
		delete (globalThis as { __cutPortalRoot?: HTMLElement }).__cutPortalRoot;
	};
}
