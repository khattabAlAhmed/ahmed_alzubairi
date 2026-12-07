import {
  createLibraryPhotoSchema,
  LIBRARY_KEY_PATTERN,
  libraryThumbKey,
  LIBRARY_URL_SECONDS,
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
  /** The new row's id, or null when a row already holds this key (it's unique). */
  insert: (row: {
    storage_key: string;
    mime: LibraryMime;
    size_bytes: number;
    file_name: string;
    album: string | null;
    uploaded_by: string;
  }) => Promise<string | null>;
  /** The row's key, or null when there's no such row. */
  keyOf: (id: string) => Promise<string | null>;
  setAlbum: (id: string, album: string | null) => Promise<boolean>;
  /** Writes a new file into `public-media`. */
  putPublic: (key: string, bytes: Uint8Array, mime: LibraryMime) => Promise<void>;
  /** Removes a file from `public-media`. */
  removePublic: (key: string) => Promise<void>;
};

/**
 * Undoes a write after a later step failed. A cleanup that fails too is
 * logged with its keys, so they can be removed by hand; the first error is
 * the one the route reports.
 */
async function cleanUp(what: string, keys: string[], remove: () => Promise<void>): Promise<void> {
  try {
    await remove();
  } catch (error) {
    console.error(`library: removing ${what} ${keys.join(", ")} failed`, error);
  }
}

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
 *
 * It removes no library file. Before its row lands, another request may
 * still record the same key; after, the files are the row's. The key is
 * unique, so a request whose insert loses answers 409. A file left without a
 * row is logged with its key, to remove by hand.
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
  } catch (error) {
    // Usually bytes that aren't an image, but sharp can also fail for want of
    // memory, while another request records the same file: so it stays.
    console.error(`library: ${key} couldn't be read as an image and was not recorded`, error);
    return adminError("file_type_not_allowed", 415, "fileTypeNotAllowed", locale);
  }

  let id: string | null;
  try {
    id = await store.insert({
      storage_key: key,
      mime: mimeOfKey(key),
      size_bytes: bytes.byteLength,
      file_name: fileName,
      album: album ?? null,
      uploaded_by: userId,
    });
  } catch (error) {
    // Another request may still record this key, so the file stays. Logged
    // so it can be removed by hand if no row ever holds it.
    console.error(`library: ${key} was uploaded but not recorded`, error);
    throw error;
  }
  if (id === null) return adminError("conflict", 409, "libraryPhotoRecorded", locale);

  const thumbKey = libraryThumbKey(key);
  try {
    await store.putThumb(thumbKey, thumb);
  } catch (error) {
    // The photo is recorded and the grid falls back to the full-size image.
    console.error(`library: thumbnail ${thumbKey} failed`, error);
  }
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
  try {
    await audit({
      actorId: userId,
      action: "library.use",
      entity: "library_photos",
      entityId: id.data,
    });
  } catch (error) {
    // No key goes back, so no item would ever hold this copy: take it down.
    await cleanUp("public copy", [publicKey], () => store.removePublic(publicKey));
    throw error;
  }
  return { status: 200, body: { key: publicKey } };
}
