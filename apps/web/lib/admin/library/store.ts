import "server-only";
import type { Database } from "@repo/db";
import { UPLOAD_TARGET_RULES } from "@repo/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";
import type { LibraryImages, LibraryRow, LibraryStore } from "./handlers";

type Client = SupabaseClient<Database>;

const LIBRARY = UPLOAD_TARGET_RULES.library.bucket;
const MEDIA = UPLOAD_TARGET_RULES.media.bucket;

/** The columns the list reads. Never `storage_key`: authenticated has no grant on it. */
const LIST_COLUMNS = "id, mime, size_bytes, file_name, album, created_at";

function fail(what: string, error: { code?: string; message?: string }): never {
  throw new Error(`library ${what} failed: ${error.code ?? error.message ?? "error"}`);
}

/**
 * `user` carries the caller's token, so RLS decides what the list returns
 * (§9). `service` writes and reaches Storage, only after the route's
 * permission check.
 */
export function createLibraryStore(user: Client, service: Client): LibraryStore {
  const files = () => service.storage.from(LIBRARY);

  return {
    async list() {
      const { data, error } = await user
        .from("library_photos")
        .select(LIST_COLUMNS)
        .order("created_at", { ascending: false });
      if (error) fail("read", error);
      return data.map(
        (row): LibraryRow => ({
          id: row.id,
          mime: row.mime,
          sizeBytes: row.size_bytes,
          fileName: row.file_name,
          album: row.album,
          createdAt: row.created_at,
        }),
      );
    },

    async keysOf(ids) {
      const { data, error } = await service.from("library_photos").select("id, storage_key").in("id", ids);
      if (error) fail("key read", error);
      return new Map(data.map((row) => [row.id, row.storage_key]));
    },

    async sign(keys, seconds) {
      if (keys.length === 0) return [];
      const { data, error } = await files().createSignedUrls(keys, seconds);
      if (error) fail("sign", error);
      return keys.map((key) => data.find((item) => item.path === key)?.signedUrl ?? null);
    },

    async isRecorded(key) {
      const { data, error } = await service.from("library_photos").select("id").eq("storage_key", key).limit(1);
      if (error) fail("read", error);
      return data.length > 0;
    },

    async read(key) {
      const { data, error } = await files().download(key);
      if (error) {
        const status = (error as { status?: number; statusCode?: string }).status;
        if (status === 400 || status === 404 || /not.?found/i.test(error.message)) return null;
        fail("download", error);
      }
      return new Uint8Array(await data.arrayBuffer());
    },

    async putThumb(key, bytes) {
      const { error } = await files().upload(key, bytes, { contentType: "image/jpeg", upsert: true });
      if (error) fail("thumbnail upload", error);
    },

    async insert(row) {
      const { data, error } = await service.from("library_photos").insert(row).select("id").single();
      if (error) fail("insert", error);
      return data.id;
    },

    async keyOf(id) {
      const { data, error } = await service
        .from("library_photos")
        .select("storage_key")
        .eq("id", id)
        .maybeSingle();
      if (error) fail("read", error);
      return data?.storage_key ?? null;
    },

    async setAlbum(id, album) {
      const { data, error } = await service.from("library_photos").update({ album }).eq("id", id).select("id");
      if (error) fail("update", error);
      return data.length > 0;
    },

    async putPublic(key, bytes, mime) {
      // No upsert: a new key every time, so a used photo never replaces another.
      const { error } = await service.storage.from(MEDIA).upload(key, bytes, { contentType: mime });
      if (error) fail("public upload", error);
    },
  };
}

/** The longest side a public copy keeps: enough for a full-width photo. */
export const PUBLIC_MAX_EDGE = 2560;
/** The longest side of a grid thumbnail. */
export const THUMB_MAX_EDGE = 480;

/**
 * sharp drops EXIF, GPS and other metadata unless asked to keep it, so a
 * re-encoded copy carries none. `rotate()` first applies the EXIF
 * orientation, so the photo stays upright without it.
 */
export const sharpImages: LibraryImages = {
  async thumbnail(bytes) {
    const out = await sharp(bytes)
      .rotate()
      .resize(THUMB_MAX_EDGE, THUMB_MAX_EDGE, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 78, mozjpeg: true })
      .toBuffer();
    return new Uint8Array(out);
  },

  async clean(bytes, mime) {
    const image = sharp(bytes)
      .rotate()
      .resize(PUBLIC_MAX_EDGE, PUBLIC_MAX_EDGE, { fit: "inside", withoutEnlargement: true });
    const out = await (mime === "image/png" ? image.png() : image.jpeg({ quality: 85, mozjpeg: true })).toBuffer();
    return new Uint8Array(out);
  },
};
