// @radix-ui/react-portal for the frame build: as upstream, but a portal with no container lands in Cut's shadow root (app.tsx), not the
// window's body, where Cut's styles do not reach.
import * as React from "react";
import ReactDOM from "react-dom";
import { Primitive } from "@radix-ui/react-primitive";

export const Portal = React.forwardRef<HTMLDivElement, React.ComponentPropsWithoutRef<typeof Primitive.div> & { container?: Element | DocumentFragment | null }>(
	(props, ref) => {
		const { container: containerProp, ...portalProps } = props;
		const [mounted, setMounted] = React.useState(false);
		React.useLayoutEffect(() => setMounted(true), []);
		const container = containerProp || (mounted && ((globalThis as { __cutPortalRoot?: HTMLElement }).__cutPortalRoot ?? document.body));
		return container ? ReactDOM.createPortal(<Primitive.div {...portalProps} ref={ref} />, container) : null;
	},
);
Portal.displayName = "Portal";
export const Root = Portal;
