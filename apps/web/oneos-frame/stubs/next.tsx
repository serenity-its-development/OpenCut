// What Cut's components import from Next, for the frame build (no Next runtime in the Craft window): links are anchors, images are <img>,
// the router stays on the host page (Cut in OneOS never navigates: host-mode.ts), scripts load nothing, the Google font is the system one.
import { forwardRef, type AnchorHTMLAttributes, type ImgHTMLAttributes } from "react";

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string | { pathname?: string }; prefetch?: boolean; replace?: boolean; scroll?: boolean };
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(({ href, prefetch: _p, replace: _r, scroll: _s, ...rest }, ref) => (
	<a ref={ref} href={typeof href === "string" ? href : (href.pathname ?? "#")} {...rest} />
));

type ImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { src: string | { src: string }; fill?: boolean; priority?: boolean; quality?: number; unoptimized?: boolean; placeholder?: string };
export const Image = forwardRef<HTMLImageElement, ImageProps>(({ src, fill, priority: _p, quality: _q, unoptimized: _u, placeholder: _ph, style, ...rest }, ref) => (
	<img ref={ref} src={typeof src === "string" ? src : src.src} style={fill ? { position: "absolute", inset: 0, width: "100%", height: "100%", ...style } : style} {...rest} />
));

const router = { push() {}, replace() {}, back() {}, forward() {}, refresh() {}, prefetch() {} };
export const useRouter = () => router;
export const useParams = () => ({});
export const usePathname = () => "/oneos";
export const useSearchParams = () => new URLSearchParams();
export function notFound(): never {
	throw new Error("cut: not found");
}

export const Script = () => null;
export const Inter = () => ({ className: "", style: {} });

export function useTheme() {
	const theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
	return { theme, resolvedTheme: theme, systemTheme: theme, themes: ["light", "dark"], setTheme() {} };
}
export const ThemeProvider = ({ children }: { children: React.ReactNode }) => children;
