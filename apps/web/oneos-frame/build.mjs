#!/usr/bin/env node
/**
 * Cut's FRAMELESS build for the OneOS Craft window (files/998; OneOS workspace/scripts/build-craft-libs.mjs runs it from the pinned tree):
 * `node apps/web/oneos-frame/build.mjs <outdir>` writes, all served from the shell's /libs/craft/cut/<key>/:
 *   opencut.js            the glue the window imports (entry.ts)
 *   opencut_app.js        Cut's host page in a shadow root (app.tsx), its CSS inside
 *   opencut_bg.wasm       opencut-wasm, compiled by the window and handed to opencut.js
 *   transcribe-worker.js  the transcription worker, started from a blob URL (the window's CSP: worker-src blob:)
 *   ort-*.{mjs,wasm}      onnxruntime-web's wasm backend, what the worker loads (never a CDN)
 *   models/...            the ONE transcription model offered here (whisper-tiny), pinned by revision and sha256; a file over the 25 MiB
 *                         static-asset cap ships gzipped alone and the worker inflates it (worker.ts frameCache)
 *   fonts/, stickers/oneos/  Cut's public font atlas and the OneOS sticker set
 *   oneos-frame.json      {files}: every file above, what build-craft-libs ships
 * Nothing is fetched from anywhere else at run time: the window's CSP names only the shell's /libs/.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import esbuild from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.dirname(here);
const repo = path.resolve(web, "../..");
const out = path.resolve(process.argv[2] ?? path.join(repo, ".oneos-out/frame"));
const MAX_ASSET_BYTES = 25 * 1024 * 1024;

// The model offered in the frame: its files at a pinned revision, each by sha256 (HF's LFS oid for the onnx).
const MODEL = {
	id: "whisper-tiny",
	repo: "onnx-community/whisper-tiny",
	revision: "ff4177021cc41f7db950912b73ea4fdf7d01d8e7",
	files: {
		"config.json": "46aeea0a406afbeb563fc8e59ca10609203df4299af6a83f73752fef369efd2d",
		"generation_config.json": "f5c67e5a4f7102f8cb4d058bc95da276bbc19eeec997267c3bb0f25ef68facd1",
		"preprocessor_config.json": "a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d",
		"tokenizer.json": "27fc476bfe7f17299480be2273fc0608e4d5a99aba2ab5dec5374b4482d1a566",
		"tokenizer_config.json": "2a4c4281cf9f51ac6ccc406fdc711a087afe6530f671fa7b80953edc498275ce",
		"onnx/encoder_model_q4.onnx": "45a55cedf1ff46606520f5938ed40c94bd4f6b38beb2a646eed8636225342488",
		"onnx/decoder_model_merged_quantized.onnx": "25e807a962b6349356d0ea5d0dfe530b7e5bf0e2a484aeca0359d03143faddd3",
	},
};
const MODEL_CACHE = process.env.CUT_MODEL_CACHE || path.join(os.homedir(), ".cache/oneos-cut-models");

const sha256 = (b) => crypto.createHash("sha256").update(b).digest("hex");

async function modelFile(name, want) {
	const cached = path.join(MODEL_CACHE, MODEL.revision, name);
	if (fs.existsSync(cached) && sha256(fs.readFileSync(cached)) === want) return fs.readFileSync(cached);
	const url = `https://huggingface.co/${MODEL.repo}/resolve/${MODEL.revision}/${name}`;
	const r = await fetch(url);
	if (!r.ok) throw new Error(`cut model: ${url} answered ${r.status}`);
	const bytes = Buffer.from(await r.arrayBuffer());
	if (sha256(bytes) !== want) throw new Error(`cut model: ${name} at ${MODEL.revision} is not sha256 ${want}`);
	fs.mkdirSync(path.dirname(cached), { recursive: true });
	fs.writeFileSync(cached, bytes);
	return bytes;
}

/** Tailwind over src/app/globals.css (and sonner's own sheet, which it would put on the document), retargeted at the shadow root. */
async function css() {
	const from = path.join(web, "src/app/globals.css");
	const cwd = process.cwd();
	process.chdir(web); // Tailwind finds its sources from the working directory
	let text;
	try {
		text = (await postcss([tailwind()]).process(fs.readFileSync(from, "utf8"), { from })).css;
	} finally {
		process.chdir(cwd);
	}
	text += `\n${fs.readFileSync(path.join(repo, "node_modules/sonner/dist/styles.css"), "utf8")}`;
	const properties = (text.match(/@property [^{]+\{[^}]*\}/g) ?? []).join("\n");
	text = text
		.replace(/@property [^{]+\{[^}]*\}/g, "")
		.replace(/:root\b/g, ":host")
		.replace(/\b100(?:vh|dvh|svh|lvh)\b/g, "100%")
		.replace(/\b100vw\b/g, "100%");
	return { text, properties };
}

const stub = path.join(here, "stubs/next.tsx");
const VIRTUAL = {
	"next/link": `export { Link as default } from ${JSON.stringify(stub)};`,
	"next/image": `export { Image as default } from ${JSON.stringify(stub)};`,
	"next/script": `export { Script as default } from ${JSON.stringify(stub)};`,
	"next/navigation": `export { useRouter, useParams, usePathname, useSearchParams, notFound } from ${JSON.stringify(stub)};`,
	"next/font/google": `export { Inter } from ${JSON.stringify(stub)};`,
	"next-themes": `export { useTheme, ThemeProvider } from ${JSON.stringify(stub)};`,
};

const frame = {
	name: "oneos-frame",
	setup(b) {
		b.onResolve({ filter: /^(next\/(link|image|script|navigation|font\/google)|next-themes)$/ }, (a) => ({ path: a.path, namespace: "cut-stub" }));
		b.onLoad({ filter: /.*/, namespace: "cut-stub" }, (a) => ({ contents: VIRTUAL[a.path], loader: "ts", resolveDir: here }));
		b.onResolve({ filter: /^@radix-ui\/react-portal$/ }, () => ({ path: path.join(here, "stubs/portal.tsx") }));
		b.onResolve({ filter: /^opencut-wasm$/ }, () => ({ path: path.join(here, "wasm-shim.ts") }));
		b.onResolve({ filter: /^opencut-wasm\/opencut_wasm_bg\.js$/ }, () => ({ path: path.join(repo, "node_modules/opencut-wasm/opencut_wasm_bg.js") }));
	},
};

const common = {
	bundle: true,
	format: "esm",
	platform: "browser",
	target: "es2022",
	minify: true,
	legalComments: "none",
	tsconfig: path.join(web, "tsconfig.json"),
	jsx: "automatic",
	loader: { ".css": "empty", ".svg": "dataurl", ".png": "dataurl" },
	logLevel: "warning",
};

const env = (extra = {}) => ({
	"process.env.NODE_ENV": '"production"',
	"process.env.CUT_SHIPPED_MODEL": JSON.stringify(MODEL.id),
	...extra,
	"process.env": "{}",
});

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const files = [];
const put = (name, bytes) => {
	const gz = bytes.length > MAX_ASSET_BYTES;
	const file = gz ? `${name}.gz` : name;
	const data = gz ? zlib.gzipSync(bytes, { level: 9 }) : bytes;
	if (data.length > MAX_ASSET_BYTES) throw new Error(`cut: ${file} is ${data.length} bytes, over the ${MAX_ASSET_BYTES} a static asset may be`);
	fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
	fs.writeFileSync(path.join(out, file), data);
	files.push(file);
	return gz;
};

const { text, properties } = await css();
await esbuild.build({ ...common, entryPoints: [path.join(here, "entry.ts")], outfile: path.join(out, "opencut.js") });
await esbuild.build({
	...common,
	entryPoints: [path.join(here, "app.tsx")],
	outfile: path.join(out, "opencut_app.js"),
	plugins: [frame],
	define: env({ __CUT_CSS__: JSON.stringify(text), __CUT_PROPERTIES__: JSON.stringify(properties) }),
});
files.push("opencut.js", "opencut_app.js");
put("opencut_bg.wasm", fs.readFileSync(path.join(repo, "node_modules/opencut-wasm/opencut_wasm_bg.wasm")));

const gzipped = [];
for (const [name, want] of Object.entries(MODEL.files)) {
	if (put(`models/${MODEL.repo}/${name}`, await modelFile(name, want))) gzipped.push(`${MODEL.repo}/${name}`);
}
await esbuild.build({
	...common,
	entryPoints: [path.join(web, "src/services/transcription/worker.ts")],
	outfile: path.join(out, "transcribe-worker.js"),
	define: env({ __CUT_GZIPPED__: JSON.stringify(gzipped) }),
});
files.push("transcribe-worker.js");
// onnxruntime-web's wasm backend: the files its bundled glue asks wasmPaths for
const ort = path.join(repo, "node_modules/@huggingface/transformers/dist");
for (const f of fs.readdirSync(ort).filter((f) => /^ort-wasm.*\.(mjs|wasm)$/.test(f))) put(f, fs.readFileSync(path.join(ort, f)));
// What Cut reads from its public dir, now under the libs dir (google-fonts.ts, stickers/providers/oneos.ts). The sticker bytes are
// written by OneOS workspace/scripts/craft-stickers.mjs --to-cut before this runs (gitignored here).
for (const dir of ["fonts", "stickers/oneos"]) {
	const from = path.join(web, "public", dir);
	if (!fs.existsSync(from)) throw new Error(`cut: ${from} is missing (stickers: run OneOS craft-stickers.mjs --to-cut ${web} first)`);
	for (const f of fs.readdirSync(from, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())) {
		const abs = path.join(f.parentPath, f.name);
		put(path.relative(path.join(web, "public"), abs), fs.readFileSync(abs));
	}
}

fs.writeFileSync(path.join(out, "oneos-frame.json"), `${JSON.stringify({ files: files.sort() }, null, 1)}\n`);
console.log(`[cut] frame build -> ${out}: ${files.length} files`);
