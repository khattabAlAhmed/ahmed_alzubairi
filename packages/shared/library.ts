import { z } from "zod";
import { uuidSchema } from "./fields";
import { MAX_ATTACHMENT_BYTES } from "./limits";

/**
 * The photo library (project.md §6.27). The team uploads photos once to the
 * private `library` bucket and picks one for a page or an item later; picking
 * copies it to `public-media`. Every route needs `content.manage`.
 */

export const LIBRARY_ALBUM_MAX_LENGTH = 200;

/** How long the list's signed URLs last. The dashboard refreshes the list before then. */
export const LIBRARY_URL_SECONDS = 600;

/** A library file's key: made by the server, at the bucket's root. */
export const LIBRARY_KEY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png)$/;

/** The key of a library photo's thumbnail, beside it in the bucket. */
export function libraryThumbKey(key: string): string {
  return `thumbs/${key.replace(/\.(jpg|png)$/, "")}.jpg`;
}

export const LIBRARY_MIMES = ["image/jpeg", "image/png"] as const;

export const libraryAlbumSchema = z
  .string()
  .trim()
  .min(1)
  .max(LIBRARY_ALBUM_MAX_LENGTH);

/** One photo as the dashboard sees it. URLs are signed and short-lived. */
export const adminLibraryPhotoSchema = z.strictObject({
  id: uuidSchema,
  fileName: z.string().min(1).max(255),
  album: z.string().nullable(),
  mime: z.enum(LIBRARY_MIMES),
  sizeBytes: z.int().positive().max(MAX_ATTACHMENT_BYTES),
  createdAt: z.string(),
  /** The full photo, for the preview. */
  url: z.url(),
  /** A small copy, for the grid. */
  thumbUrl: z.url(),
});

export type AdminLibraryPhoto = z.infer<typeof adminLibraryPhotoSchema>;

/** `GET /api/admin/library` */
export const adminLibraryListResponseSchema = z.strictObject({
  photos: z.array(adminLibraryPhotoSchema),
});

export type AdminLibraryListResponse = z.infer<typeof adminLibraryListResponseSchema>;

/**
 * `POST /api/admin/library`: records a photo after `upload-url` and
 * `finalize` with target `library`. `key` is the key `finalize` returned.
 */
export const createLibraryPhotoSchema = z.strictObject({
  key: z.string().regex(LIBRARY_KEY_PATTERN),
  fileName: z.string().trim().min(1).max(255),
  album: libraryAlbumSchema.nullable().optional(),
});

export type CreateLibraryPhotoRequest = z.infer<typeof createLibraryPhotoSchema>;

/** `PATCH /api/admin/library`: moves a photo to another album, or to none. */
export const updateLibraryPhotoSchema = z.strictObject({
  id: uuidSchema,
  album: libraryAlbumSchema.nullable(),
});

export type UpdateLibraryPhotoRequest = z.infer<typeof updateLibraryPhotoSchema>;

/**
 * `POST /api/admin/library/:id/use`: copies the photo to `public-media`,
 * without its metadata, and returns the new key for an image field.
 */
export const useLibraryPhotoResponseSchema = z.strictObject({
  key: z.string().min(1),
});

export type UseLibraryPhotoResponse = z.infer<typeof useLibraryPhotoResponseSchema>;
