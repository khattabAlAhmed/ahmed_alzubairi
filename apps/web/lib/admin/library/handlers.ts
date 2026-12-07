import {
  createLibraryPhotoSchema,
  LIBRARY_KEY_PATTERN,
  libraryThumbKey,
  updateLibraryPhotoSchema,
  uuidSchema,
  type AdminLibraryListResponse,
  type AdminLibraryPhoto,
  type IdResponse,
  type Locale,
  type OkResponse,
  type UseLibraryPhotoResponse,
} from "@repo/shared";
import type { AuditEntry } from "../audit";
import { adminError, baseError, type AdminError } from "../permissions";

/** How long the dashboard's signed library URLs last (§6.27). */
export const LIBRARY_URL_SECONDS = 600;

/** A library row as the user client returns it: never its storage key (§9). */
export type LibraryRow = {
  id: string;
  mime: string;
  sizeBytes: number;
  fileName: string;
  album: string | null;
  createdAt: string;
};

export type LibraryMime = "image/jpeg" | "image/png";

/** The database and Storage, behind an interface so tests can replace them. */
export type LibraryStore = {
  /** Every photo the caller may see, newest first: the user client, so RLS applies. */
  list: () => Promise<LibraryRow[]>;
  /** The storage keys of these rows (service client). */
  keysOf: (ids: string[]) => Promise<Map<string, string>>;
  /** Signed URLs for these library keys, in the same order. */
  sign: (keys: string[], seconds: number) => Promise<(string | null)[]>;
  /** True when a row already holds this key. */
  isRecorded: (key: string) => Promise<boolean>;
  /** A library file's bytes, or null when it doesn't exist. */
  read: (key: string) => Promise<Uint8Array | null>;
  /** Writes a thumbnail into the library bucket. */
  putThumb: (key: string, bytes: Uint8Array) => Promise<void>;
  insert: (row: {
    storage_key: string;
    mime: LibraryMime;
    size_bytes: number;
    file_name: string;
    album: string | null;
    uploaded_by: string;
  }) => Promise<string>;
  /** The row's key, or null when there's no such row. */
  keyOf: (id: string) => Promise<string | null>;
  setAlbum: (id: string, album: string | null) => Promise<boolean>;
  /** Writes a new file into `public-media`. */
  putPublic: (key: string, bytes: Uint8Array, mime: LibraryMime) => Promise<void>;
};

/** Image work, behind an interface so tests don't need sharp. */
export type LibraryImages = {
  /** A small JPEG for the grid. Throws when the bytes aren't an image. */
  thumbnail: (bytes: Uint8Array) => Promise<Uint8Array>;
  /** The photo re-encoded in its own type, upright, without metadata. */
  clean: (bytes: Uint8Array, mime: LibraryMime) => Promise<Uint8Array>;
};

export type LibraryDeps = {
  locale: Locale;
  /** The signed-in user, after `requirePermission(content.manage)` passed. */
  userId: string;
  store: LibraryStore;
  images: LibraryImages;
  audit: (entry: AuditEntry) => Promise<void>;
  newUuid?: () => string;
};

type Result<Body> = { status: 200; body: Body } | AdminError;

const mimeOfKey = (key: string): LibraryMime => (key.endsWith(".png") ? "image/png" : "image/jpeg");
const extensionOf = (mime: LibraryMime) => (mime === "image/png" ? "png" : "jpg");

/** `GET /api/admin/library` */
export async function listLibraryPhotos({ store }: LibraryDeps): Promise<Result<AdminLibraryListResponse>> {
  const rows = await store.list();
  if (rows.length === 0) return { status: 200, body: { photos: [] } };
  const keys = await store.keysOf(rows.map((row) => row.id));
  const listed = rows.flatMap((row) => {
    const key = keys.get(row.id);
    return key ? [{ row, key }] : [];
  });
  const urls = await store.sign(
    listed.flatMap(({ key }) => [key, libraryThumbKey(key)]),
    LIBRARY_URL_SECONDS,
  );
  const photos = listed.flatMap(({ row }, index): AdminLibraryPhoto[] => {
    const url = urls[index * 2];
    const thumbUrl = urls[index * 2 + 1] ?? url;
    if (!url || !thumbUrl) return [];
    return [
      {
        id: row.id,
        fileName: row.fileName,
        album: row.album,
        mime: mimeOfKey(keys.get(row.id) ?? ""),
        sizeBytes: row.sizeBytes,
        createdAt: row.createdAt,
        url,
        thumbUrl,
      },
    ];
  });
  return { status: 200, body: { photos } };
}

/**
 * `POST /api/admin/library`: records a photo `finalize` already checked, and
 * makes its thumbnail. Only a key at the bucket's root, which only `finalize`
 * can write, and only once.
 */
export async function createLibraryPhoto(
  body: unknown,
  { locale, userId, store, images, audit }: LibraryDeps,
): Promise<Result<IdResponse>> {
  const parsed = createLibraryPhotoSchema.safeParse(body);
  if (!parsed.success) return baseError("validation_failed", 400, locale);
  const { key, fileName, album } = parsed.data;

  if (await store.isRecorded(key)) return adminError("conflict", 409, "libraryPhotoRecorded", locale);
  const bytes = await store.read(key);
  if (!bytes) return adminError("not_found", 404, "uploadNotFound", locale);

  let thumb: Uint8Array;
  try {
    thumb = await images.thumbnail(bytes);
  } catch {
    return adminError("file_type_not_allowed", 415, "fileTypeNotAllowed", locale);
  }
  await store.putThumb(libraryThumbKey(key), thumb);

  const id = await store.insert({
    storage_key: key,
    mime: mimeOfKey(key),
    size_bytes: bytes.byteLength,
    file_name: fileName,
    album: album ?? null,
    uploaded_by: userId,
  });
  await audit({ actorId: userId, action: "library.upload", entity: "library_photos", entityId: id });
  return { status: 200, body: { id } };
}

/** `PATCH /api/admin/library`: moves a photo to another album, or to none. */
export async function updateLibraryPhoto(
  body: unknown,
  { locale, userId, store, audit }: LibraryDeps,
): Promise<Result<OkResponse>> {
  const parsed = updateLibraryPhotoSchema.safeParse(body);
  if (!parsed.success) return baseError("validation_failed", 400, locale);
  if (!(await store.setAlbum(parsed.data.id, parsed.data.album))) {
    return adminError("not_found", 404, "notFound", locale);
  }
  await audit({ actorId: userId, action: "library.move", entity: "library_photos", entityId: parsed.data.id });
  return { status: 200, body: { ok: true } };
}

/**
 * `POST /api/admin/library/:id/use`: copies the photo to `public-media` as a
 * new file, re-encoded without its metadata, for an image field to carry.
 */
export async function copyLibraryPhotoToPublic(
  rawId: unknown,
  { locale, userId, store, images, audit, newUuid = () => crypto.randomUUID() }: LibraryDeps,
): Promise<Result<UseLibraryPhotoResponse>> {
  const id = uuidSchema.safeParse(rawId);
  if (!id.success) return adminError("not_found", 404, "notFound", locale);
  const key = await store.keyOf(id.data);
  if (!key || !LIBRARY_KEY_PATTERN.test(key)) return adminError("not_found", 404, "notFound", locale);
  const bytes = await store.read(key);
  if (!bytes) return adminError("not_found", 404, "notFound", locale);

  const mime = mimeOfKey(key);
  const publicKey = `${newUuid()}.${extensionOf(mime)}`;
  await store.putPublic(publicKey, await images.clean(bytes, mime), mime);
  await audit({
    actorId: userId,
    action: "library.use",
    entity: "library_photos",
    entityId: id.data,
  });
  return { status: 200, body: { key: publicKey } };
}
