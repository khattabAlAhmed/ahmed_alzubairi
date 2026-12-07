import { join, resolve } from "node:path";
import { LIBRARY_ALBUM_MAX_LENGTH, UPLOAD_TARGET_RULES } from "@repo/shared";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { PUBLIC_MAX_EDGE, THUMB_MAX_EDGE as STORE_THUMB_MAX_EDGE } from "@/lib/admin/library/store";
import {
  ALBUM_MAX_LENGTH,
  LIBRARY_BUCKET,
  LIBRARY_MAX_BYTES,
  MAX_EDGE,
  THUMB_MAX_EDGE,
  albumOf,
  encode,
  identity,
  parseOptions,
  planImport,
  removeAfterFailure,
} from "./import-library.mjs";

describe("the script's copies of shared values", () => {
  it("match packages/shared and the dashboard's upload", () => {
    expect(LIBRARY_BUCKET).toBe(UPLOAD_TARGET_RULES.library.bucket);
    expect(LIBRARY_MAX_BYTES).toBe(UPLOAD_TARGET_RULES.library.maxBytes);
    expect(ALBUM_MAX_LENGTH).toBe(LIBRARY_ALBUM_MAX_LENGTH);
    expect(MAX_EDGE).toBe(PUBLIC_MAX_EDGE);
    expect(THUMB_MAX_EDGE).toBe(STORE_THUMB_MAX_EDGE);
  });
});

describe("parseOptions", () => {
  it("is a dry run unless --apply", () => {
    expect(parseOptions(["photos"], "/home")).toEqual({ folder: resolve("/home", "photos"), apply: false });
    expect(parseOptions(["--", "/abs", "--apply"], "/home")).toEqual({ folder: "/abs", apply: true });
  });

  it("needs exactly one folder", () => {
    expect(() => parseOptions([], "/home")).toThrow(/Usage/);
    expect(() => parseOptions(["a", "b"], "/home")).toThrow(/Usage/);
  });
});

describe("planImport", () => {
  it("makes each first-level folder an album, and root files have none", () => {
    expect(albumOf("photo.jpg")).toBeNull();
    expect(albumOf(join("قمة نيروبي", "a.jpg"))).toBe("قمة نيروبي");
    expect(albumOf(join("Aden 2024", "day 2", "a.jpg"))).toBe("Aden 2024");
    expect(albumOf(join("x".repeat(250), "a.jpg"))).toHaveLength(ALBUM_MAX_LENGTH);
  });

  it("imports JPG and PNG only, and leaves hidden files out", () => {
    const { planned, skipped } = planImport([
      join("Aden", "b.JPEG"),
      join("Aden", "a.png"),
      "clip.mp4",
      "scan.pdf",
      join("Aden", ".DS_Store"),
      join(".trash", "old.jpg"),
      join("Aden", ".cache", "c.jpg"),
    ]);
    expect(planned).toEqual([
      { path: join("Aden", "a.png"), fileName: "a.png", album: "Aden", mime: "image/png" },
      { path: join("Aden", "b.JPEG"), fileName: "b.JPEG", album: "Aden", mime: "image/jpeg" },
    ]);
    expect(skipped.map((file) => file.path)).toEqual(["clip.mp4", "scan.pdf"]);
  });

  it("tells the same name in two albums apart", () => {
    expect(identity("a.jpg", "Aden")).not.toBe(identity("a.jpg", null));
    expect(identity("a.jpg", null)).toBe(identity("a.jpg", null));
  });
});

describe("encode", () => {
  it("drops EXIF and GPS, caps the size, and makes a JPEG thumbnail", async () => {
    const source = new Uint8Array(
      await sharp({ create: { width: 4000, height: 3000, channels: 3, background: "#7a5" } })
        .jpeg()
        .withExif({ IFD0: { Make: "PhoneCo", Model: "X1" }, IFD3: { GPSLatitudeRef: "N" } })
        .toBuffer(),
    );
    const { photo, thumb } = await encode(source, "image/jpeg");
    const photoMeta = await sharp(photo).metadata();
    expect(photoMeta.exif).toBeUndefined();
    expect(photoMeta.width).toBe(MAX_EDGE);
    const thumbMeta = await sharp(thumb).metadata();
    expect(thumbMeta.format).toBe("jpeg");
    expect(thumbMeta.exif).toBeUndefined();
    expect(thumbMeta.width).toBe(THUMB_MAX_EDGE);
  });

  it("keeps a PNG a PNG", async () => {
    const source = new Uint8Array(
      await sharp({ create: { width: 10, height: 10, channels: 4, background: "#0000" } }).png().toBuffer(),
    );
    expect((await sharp((await encode(source, "image/png")).photo).metadata()).format).toBe("png");
  });
});

describe("removeAfterFailure", () => {
  const keys = ["a.jpg", "thumbs/a.jpg"];

  it("says nothing when the files are gone", async () => {
    expect(await removeAfterFailure({ remove: async () => ({ error: null }) }, keys)).toBe("");
  });

  it("names both keys and the cleanup error, whether removal answers an error or throws", async () => {
    const answered = await removeAfterFailure({ remove: async () => ({ error: { message: "denied" } }) }, keys);
    const thrown = await removeAfterFailure({ remove: async () => Promise.reject(new Error("network down")) }, keys);
    for (const [note, problem] of [
      [answered, "denied"],
      [thrown, "network down"],
    ] as const) {
      expect(note).toContain("a.jpg and thumbs/a.jpg");
      expect(note).toContain(problem);
      expect(note).toContain("remove them by hand");
    }
  });
});
