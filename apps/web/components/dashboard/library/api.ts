import {
  adminLibraryListResponseSchema,
  UPLOAD_TARGET_RULES,
  type AdminLibraryPhoto,
  type FileMime,
} from "@repo/shared";
import { sendJson, type SendResult } from "../documents/send";
import { uploadFile, UploadError } from "../content/upload";

/** The library, from `GET /api/admin/library` (`content.manage`). */
export async function fetchLibrary(fetchImpl: typeof fetch = fetch): Promise<AdminLibraryPhoto[] | null> {
  try {
    const response = await fetchImpl("/api/admin/library", { cache: "no-store" });
    if (!response.ok) return null;
    const parsed = adminLibraryListResponseSchema.safeParse(await response.json());
    return parsed.success ? parsed.data.photos : null;
  } catch {
    return null;
  }
}

const RULES = UPLOAD_TARGET_RULES.library;

/** What the picker offers: JPEG and PNG. */
export const LIBRARY_ACCEPT = RULES.mimes.join(",");

/** Why a file can't go to the library, or null when it can. The server checks again. */
export function libraryFileProblem(file: File): "fileType" | "fileSize" | null {
  if (!(RULES.mimes as readonly string[]).includes(file.type as FileMime)) return "fileType";
  if (file.size > RULES.maxBytes) return "fileSize";
  return null;
}

/**
 * Uploads one photo to the library: the upload routes with target `library`,
 * then `POST /api/admin/library` records it with its album.
 */
export async function uploadToLibrary(
  file: File,
  album: string | null,
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult<{ id: string }>> {
  let key: string;
  try {
    key = await uploadFile(file, "library", fetchImpl);
  } catch (error) {
    return { ok: false, message: error instanceof UploadError ? error.serverMessage : null };
  }
  return sendJson<{ id: string }>("POST", "/api/admin/library", { key, fileName: file.name, album }, fetchImpl);
}

/** `PATCH /api/admin/library`: another album, or none. */
export function movePhoto(id: string, album: string | null, fetchImpl?: typeof fetch) {
  return sendJson("PATCH", "/api/admin/library", { id, album }, fetchImpl);
}

/** `POST /api/admin/library/:id/use`: a public copy's key for an image field. */
export function copyPhotoForUse(id: string, fetchImpl?: typeof fetch) {
  return sendJson<{ key: string }>("POST", `/api/admin/library/${encodeURIComponent(id)}/use`, {}, fetchImpl);
}

/** `DELETE /api/admin/library_photos/:id` (`data.delete`), confirmed with the id (§8). */
export function deletePhoto(id: string, fetchImpl?: typeof fetch) {
  return sendJson("DELETE", `/api/admin/library_photos/${encodeURIComponent(id)}`, { confirm: id }, fetchImpl);
}

/** The albums in use, sorted in the page's language. */
export function albumsOf(photos: readonly AdminLibraryPhoto[], locale: string): string[] {
  const names = new Set(photos.flatMap((photo) => (photo.album ? [photo.album] : [])));
  return [...names].toSorted((a, b) => a.localeCompare(b, locale));
}

/** "" for every photo, NO_ALBUM for photos without one, or an album's name. */
export const NO_ALBUM = "\u0000none";

export function filterByAlbum(photos: readonly AdminLibraryPhoto[], album: string): AdminLibraryPhoto[] {
  if (album === "") return [...photos];
  if (album === NO_ALBUM) return photos.filter((photo) => photo.album === null);
  return photos.filter((photo) => photo.album === album);
}
