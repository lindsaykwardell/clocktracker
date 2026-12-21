import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

export function dataBlock(kind: string, value: unknown) {
  const json = JSON.stringify(value).replace(/</g, "\\u003c");
  return `<script type="application/json" data-kind="${kind}">${json}</script>\n`;
}

export function documentStart(js: string, css: string) {
  const digest = createHash("sha256").update(js).digest("base64");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${digest}'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'"><title>ClockTracker archive</title><style>${css}</style><body><main id="archive"></main>\n`;
}

export function archiveAssetRegistry() {
  const sources = new Map<
    string,
    { id: string; source: string; photo: boolean }
  >();
  function register(source: string, photo = false) {
    if (!source) return "";
    const key = (photo ? "photo:" : "art:") + source;
    let item = sources.get(key);
    if (!item) {
      item = { id: String(sources.size + 1), source, photo };
      sources.set(key, item);
    }
    return item.id;
  }
  return { register, sources };
}

export async function readArchiveImage(
  source: string,
  photo: boolean,
  storage: string,
) {
  if (
    !photo &&
    /^data:image\/(?:png|webp|jpeg|gif);base64,[a-zA-Z0-9+/=]+$/.test(source)
  )
    return source;
  if (!photo && /^\/img\/(?:[\w-]+\/)*[\w-]+\.(?:png|webp|jpg)$/.test(source)) {
    const path = source.replace(
      /^\/img\/(?:role|reminder)\/([\w-]+)\.(?:webp|png)$/,
      "/img/role/160x160/$1.webp",
    );
    for (const root of [".output/public", "public"]) {
      try {
        const bytes = await readFile(resolve(root, "." + path));
        return `data:image/${path.endsWith("webp") ? "webp" : path.endsWith("png") ? "png" : "jpeg"};base64,${bytes.toString("base64")}`;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
    return null;
  }
  const bucket = new URL(
    "/storage/v1/object/public/game-attachments/",
    storage,
  );
  const url = new URL(source, bucket);
  const attachment =
    photo &&
    url.origin === bucket.origin &&
    url.pathname.startsWith(bucket.pathname);
  const tigris =
    url.origin === "https://fly.storage.tigris.dev" &&
    (photo ? url.pathname.startsWith("/clocktracker-storage/game-attachments/") : /^\/clocktracker-storage\/(?:role-images|avatars)\//.test(url.pathname));
  const discordAvatar =
    !photo &&
    url.origin === "https://cdn.discordapp.com" &&
    /^\/avatars\/\d+\/(?:a_)?[a-f0-9]{32}\.(?:png|webp|gif|jpg)$/.test(url.pathname);
  if ((!attachment && !tigris && !discordAvatar) || url.username || url.password) return null;
  try {
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    const type = response.headers.get("content-type")?.split(";")[0];
    if (!response.ok || !type || !/^image\/(jpeg|png|webp|gif)$/.test(type)) {
      await response.body?.cancel();
      return null;
    }
    return `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}
