/**
 * `pnpm import-library <folder>`: loads a folder of photos into the photo
 * library (project.md §6.27), one album per sub-folder. It's for the first
 * load of Ahmed's archive; after that, the team uploads from the dashboard.
 *
 * Every photo is re-encoded on the way in: turned upright, at most 2560 px on
 * its longest side, and without EXIF, GPS or camera data. Each also gets the
 * grid thumbnail the dashboard makes. A dry run is the default.
 *
 * Usage: see `scripts/README.md`.
 */
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { basename, extname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

// Copies of values in packages/shared, which plain `node` can't import.
// import-library.test.ts checks they still match.
export const LIBRARY_BUCKET = "library";
export const LIBRARY_MAX_BYTES = 10 * 1024 * 1024;
export const ALBUM_MAX_LENGTH = 200;
export const FILE_NAME_MAX_LENGTH = 255;
/** The same sizes as the dashboard's upload (lib/admin/library/store.ts). */
export const MAX_EDGE = 2560;
export const THUMB_MAX_EDGE = 480;
/** Rows per read of the existing library. */
const READ_PAGE = 500;

const EXTENSIONS: Record<string, "image/jpeg" | "image/png"> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

export type Planned = {
  path: string;
  fileName: string;
  album: string | null;
  mime: "image/jpeg" | "image/png";
};

export type Skipped = { path: string; reason: string };

export type Options = { folder: string; apply: boolean };

export function parseOptions(argv: readonly string[], cwd: string): Options {
  const { values, positionals } = parseArgs({
    args: argv.filter((arg) => arg !== "--"),
    options: { apply: { type: "boolean", default: false }, help: { type: "boolean", default: false } },
    allowPositionals: true,
  });
  if (values.help || positionals.length !== 1) {
    throw new Error("Usage: pnpm import-library <folder> [--apply]");
  }
  return { folder: resolve(cwd, positionals[0] as string), apply: values.apply };
}

/** The album of a file: its first folder under the root, or none at the root. */
export function albumOf(relativePath: string): string | null {
  const parts = relativePath.split(sep).filter(Boolean);
  if (parts.length < 2) return null;
  const album = (parts[0] as string).trim().slice(0, ALBUM_MAX_LENGTH).trim();
  return album === "" ? null : album;
}

/**
 * Sorts the files under the root into photos to import and files to skip.
 * `relativePaths` use the platform separator. Hidden files, and everything
 * in a hidden folder (`.trash/a.jpg`), are left out.
 */
export function planImport(relativePaths: readonly string[]): { planned: Planned[]; skipped: Skipped[] } {
  const planned: Planned[] = [];
  const skipped: Skipped[] = [];
  for (const path of [...relativePaths].toSorted()) {
    const name = basename(path);
    if (path.split(sep).some((part) => part.startsWith("."))) continue;
    const mime = EXTENSIONS[extname(name).toLowerCase()];
    if (!mime) {
      skipped.push({ path, reason: "not a JPG or PNG" });
      continue;
    }
    planned.push({ path, fileName: name.slice(0, FILE_NAME_MAX_LENGTH), album: albumOf(path), mime });
  }
  return { planned, skipped };
}

/** The pair that says a photo is already in the library. */
export const identity = (fileName: string, album: string | null) => `${album ?? ""}\u0000${fileName}`;

async function listFiles(root: string): Promise<string[]> {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)));
}

/** The photo without metadata, upright and at most MAX_EDGE, and its thumbnail. */
export async function encode(bytes: Uint8Array, mime: Planned["mime"]) {
  const { default: sharp } = await import("sharp");
  const resized = sharp(bytes)
    .rotate()
    .resize(MAX_EDGE, MAX_EDGE, { fit: "inside", withoutEnlargement: true });
  const photo = await (mime === "image/png" ? resized.png() : resized.jpeg({ quality: 85, mozjpeg: true })).toBuffer();
  const thumb = await sharp(bytes)
    .rotate()
    .resize(THUMB_MAX_EDGE, THUMB_MAX_EDGE, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 78, mozjpeg: true })
    .toBuffer();
  return { photo: new Uint8Array(photo), thumb: new Uint8Array(thumb) };
}

/**
 * Removes files a failed import left behind. Returns "" when they're gone, or
 * a note naming them and why they stay, whether the removal answered an error
 * or threw.
 */
export async function removeAfterFailure(
  files: { remove: (keys: string[]) => Promise<{ error: { message: string } | null }> },
  keys: string[],
): Promise<string> {
  let problem: string | null;
  try {
    problem = (await files.remove(keys)).error?.message ?? null;
  } catch (error) {
    problem = error instanceof Error ? error.message : String(error);
  }
  return problem === null ? "" : `; removing ${keys.join(" and ")} failed too (${problem}), remove them by hand`;
}

function readEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Run with --env-file (see scripts/README.md).`);
  return value;
}

async function main() {
  const options = parseOptions(process.argv.slice(2), process.env.INIT_CWD ?? process.cwd());
  const { planned, skipped } = planImport(await listFiles(options.folder));
  for (const file of skipped) console.log(`skip  ${file.path}: ${file.reason}`);

  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient(readEnv("NEXT_PUBLIC_SUPABASE_URL"), readEnv("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const known = new Set<string>();
  // The Data API caps one answer (`max_rows`), so read page after page,
  // in a stable order, until one comes back empty.
  for (let from = 0; ; ) {
    const { data, error } = await client
      .from("library_photos")
      .select("file_name, album")
      .order("id")
      .range(from, from + READ_PAGE - 1);
    if (error) throw new Error(`Couldn't read the library: ${error.message}`);
    if (data.length === 0) break;
    for (const row of data) known.add(identity(row.file_name, row.album));
    from += data.length;
  }

  let added = 0;
  let failed = 0;
  let would = 0;
  for (const file of planned) {
    const label = `${file.album ?? "(no album)"} / ${file.fileName}`;
    if (known.has(identity(file.fileName, file.album))) {
      console.log(`have  ${label}`);
      continue;
    }
    if (!options.apply) {
      // The same name twice in one album: the apply run adds the first only.
      known.add(identity(file.fileName, file.album));
      would += 1;
      console.log(`would ${label}`);
      continue;
    }
    try {
      const { photo, thumb } = await encode(await readFile(join(options.folder, file.path)), file.mime);
      if (photo.byteLength > LIBRARY_MAX_BYTES) throw new Error("still over 10 MB after resizing");
      const id = randomUUID();
      const key = `${id}.${file.mime === "image/png" ? "png" : "jpg"}`;
      const thumbKey = `thumbs/${id}.jpg`;
      const files = client.storage.from(LIBRARY_BUCKET);
      const up = await files.upload(key, photo, { contentType: file.mime });
      if (up.error) throw new Error(`upload: ${up.error.message}`);
      const upThumb = await files.upload(thumbKey, thumb, { contentType: "image/jpeg" });
      const row = upThumb.error
        ? { error: upThumb.error }
        : await client.from("library_photos").insert({
            storage_key: key,
            mime: file.mime,
            size_bytes: photo.byteLength,
            file_name: file.fileName,
            album: file.album,
          });
      if (row.error) throw new Error(`${row.error.message}${await removeAfterFailure(files, [key, thumbKey])}`);
      known.add(identity(file.fileName, file.album));
      added += 1;
      console.log(`added ${label}`);
    } catch (error) {
      failed += 1;
      console.error(`FAIL  ${label}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  console.log(
    options.apply
      ? `${added} added, ${failed} failed, ${skipped.length} skipped.`
      : `Dry run: ${would} to add, ${skipped.length} skipped, nothing written. Add --apply to import.`,
  );
  if (failed > 0) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
