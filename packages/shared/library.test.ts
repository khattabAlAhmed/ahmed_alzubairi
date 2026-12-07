import { describe, expect, it } from "vitest";
import {
  createLibraryPhotoSchema,
  LIBRARY_KEY_PATTERN,
  libraryThumbKey,
  updateLibraryPhotoSchema,
} from "./library";
import { ROUTES } from "./routes";
import { UPLOAD_TARGET_RULES } from "./uploads";

const ID = "123e4567-e89b-42d3-a456-426614174000";
const KEY = `${ID}.jpg`;

describe("library keys", () => {
  it.each([KEY, `${ID}.png`])("accepts the server-made key %s", (key) => {
    expect(LIBRARY_KEY_PATTERN.test(key)).toBe(true);
  });

  it.each([
    `pending/${KEY}`,
    `thumbs/${KEY}`,
    `../${KEY}`,
    `${ID}.pdf`,
    `${ID}.JPG`,
    "photo.jpg",
  ])("refuses %s", (key) => {
    expect(LIBRARY_KEY_PATTERN.test(key)).toBe(false);
  });

  it("puts a thumbnail beside its photo, always as a JPEG", () => {
    expect(libraryThumbKey(KEY)).toBe(`thumbs/${ID}.jpg`);
    expect(libraryThumbKey(`${ID}.png`)).toBe(`thumbs/${ID}.jpg`);
  });
});

describe("library requests", () => {
  it("record a finalized photo with or without an album", () => {
    expect(createLibraryPhotoSchema.safeParse({ key: KEY, fileName: "a.jpg", album: "Nairobi" }).success).toBe(true);
    expect(createLibraryPhotoSchema.safeParse({ key: KEY, fileName: "a.jpg" }).success).toBe(true);
    expect(createLibraryPhotoSchema.safeParse({ key: KEY, fileName: "a.jpg", album: null }).success).toBe(true);
  });

  it.each([
    ["a client path", { key: "documents/secret.jpg", fileName: "a.jpg" }],
    ["a pending key", { key: `pending/${KEY}`, fileName: "a.jpg" }],
    ["an empty album", { key: KEY, fileName: "a.jpg", album: "  " }],
    ["an album over 200 characters", { key: KEY, fileName: "a.jpg", album: "a".repeat(201) }],
    ["an unknown field", { key: KEY, fileName: "a.jpg", bucket: "documents" }],
  ])("refuse %s", (_, body) => {
    expect(createLibraryPhotoSchema.safeParse(body).success).toBe(false);
  });

  it("move a photo to an album, or out of every album", () => {
    expect(updateLibraryPhotoSchema.safeParse({ id: ID, album: "Aden" }).success).toBe(true);
    expect(updateLibraryPhotoSchema.safeParse({ id: ID, album: null }).success).toBe(true);
    expect(updateLibraryPhotoSchema.safeParse({ id: ID }).success).toBe(false);
  });

  it("are in the route list", () => {
    expect(ROUTES["POST /api/admin/library"].body).toBe(createLibraryPhotoSchema);
    expect(ROUTES["POST /api/admin/library/:id/use"].params.safeParse({ id: ID }).success).toBe(true);
  });

  it("upload only JPEG and PNG to the private library bucket", () => {
    expect(UPLOAD_TARGET_RULES.library).toMatchObject({ bucket: "library", mimes: ["image/jpeg", "image/png"] });
    const { body } = ROUTES["POST /api/admin/uploads/upload-url"];
    expect(body.safeParse({ target: "library", fileName: "a.pdf", mime: "application/pdf", sizeBytes: 10 }).success).toBe(false);
    expect(body.safeParse({ target: "library", fileName: "a.png", mime: "image/png", sizeBytes: 10 }).success).toBe(true);
  });
});
