import { PERMISSIONS, type Permission } from "@repo/shared";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import type { AuditEntry } from "../audit";
import type { PermissionDeps } from "../permissions";
import {
  createLibraryPhoto,
  listLibraryPhotos,
  updateLibraryPhoto,
  copyLibraryPhotoToPublic,
  type LibraryDeps,
  type LibraryImages,
  type LibraryMime,
  type LibraryRow,
  type LibraryStore,
} from "./handlers";
import { handleLibraryRequest, type LibraryRouteDeps } from "./route";
import { PUBLIC_MAX_EDGE, sharpImages, THUMB_MAX_EDGE } from "./store";

vi.mock("@clerk/nextjs/server", () => ({ auth: vi.fn() }));
vi.mock("@/lib/supabase/user", () => ({ createUserClient: vi.fn() }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: vi.fn() }));

const USER = "user_editor";
const ID = "123e4567-e89b-42d3-a456-426614174000";
const KEY = "3f8a7c1e-2b4d-4e6f-8a9b-0c1d2e3f4a5b.jpg";
const NEW_UUID = "9f8a7c1e-2b4d-4e6f-8a9b-0c1d2e3f4a5b";
const BYTES = new Uint8Array([1, 2, 3, 4]);
const THUMB = "thumbs/3f8a7c1e-2b4d-4e6f-8a9b-0c1d2e3f4a5b.jpg";

type Row = LibraryRow & { key: string };

/** An in-memory store: rows, the library bucket, and public-media. */
function memoryStore(rows: Row[] = []) {
  const library = new Map<string, Uint8Array>([[KEY, BYTES]]);
  const media = new Map<string, { bytes: Uint8Array; mime: LibraryMime }>();
  const inserted: Parameters<LibraryStore["insert"]>[0][] = [];
  const store: LibraryStore = {
    list: async () =>
      rows.map((row) => ({
        id: row.id,
        fileName: row.fileName,
        album: row.album,
        mime: row.mime,
        sizeBytes: row.sizeBytes,
        createdAt: row.createdAt,
      })),
    keysOf: async (ids) =>
      new Map(
        rows
          .filter((row) => ids.includes(row.id))
          .map((row) => [row.id, row.key]),
      ),
    sign: async (keys, seconds) =>
      keys.map(
        (key) => `https://storage.example/sign/library/${key}?s=${seconds}`,
      ),
    isRecorded: async (key) => rows.some((row) => row.key === key),
    read: async (key) => library.get(key) ?? null,
    putThumb: async (key, bytes) => void library.set(key, bytes),
    insert: async (row) => {
      if (rows.some((existing) => existing.key === row.storage_key))
        return null;
      inserted.push(row);
      rows.push({
        id: ID,
        key: row.storage_key,
        mime: row.mime,
        sizeBytes: row.size_bytes,
        fileName: row.file_name,
        album: row.album,
        createdAt: "2026-12-07T19:00:00Z",
      });
      return ID;
    },
    keyOf: async (id) => rows.find((row) => row.id === id)?.key ?? null,
    setAlbum: async (id, album) => {
      const row = rows.find((candidate) => candidate.id === id);
      if (!row) return false;
      row.album = album;
      return true;
    },
    putPublic: async (key, bytes, mime) => void media.set(key, { bytes, mime }),
    removeLibrary: async (keys) => keys.forEach((key) => library.delete(key)),
    removePublic: async (key) => void media.delete(key),
  };
  return { store, library, media, inserted };
}

const fakeImages: LibraryImages = {
  thumbnail: async () => new Uint8Array([9]),
  clean: async () => new Uint8Array([7, 7]),
};

const row = (fields: Partial<Row> = {}): Row => ({
  id: ID,
  key: KEY,
  mime: "image/jpeg",
  sizeBytes: 4,
  fileName: "nairobi.jpg",
  album: "Nairobi",
  createdAt: "2026-12-07T19:00:00Z",
  ...fields,
});

function deps(store: LibraryStore, images: LibraryImages = fakeImages) {
  const audits: AuditEntry[] = [];
  const value: LibraryDeps = {
    locale: "en",
    userId: USER,
    store,
    images,
    audit: async (entry) => void audits.push(entry),
    newUuid: () => NEW_UUID,
  };
  return { deps: value, audits };
}

describe("listLibraryPhotos", () => {
  it("signs each photo and its thumbnail for 10 minutes", async () => {
    const { store } = memoryStore([row()]);
    const result = await listLibraryPhotos(deps(store).deps);
    expect(result.status).toBe(200);
    expect(result.body).toEqual({
      photos: [
        {
          id: ID,
          fileName: "nairobi.jpg",
          album: "Nairobi",
          mime: "image/jpeg",
          sizeBytes: 4,
          createdAt: "2026-12-07T19:00:00Z",
          url: `https://storage.example/sign/library/${KEY}?s=600`,
          thumbUrl:
            "https://storage.example/sign/library/thumbs/3f8a7c1e-2b4d-4e6f-8a9b-0c1d2e3f4a5b.jpg?s=600",
        },
      ],
    });
  });

  it("never returns a storage key", async () => {
    const { store } = memoryStore([row()]);
    const { body } = await listLibraryPhotos(deps(store).deps);
    expect(JSON.stringify(body)).not.toMatch(/storage_?key/i);
    expect(
      Object.keys((body as { photos: object[] }).photos[0] ?? {}),
    ).not.toContain("key");
  });

  it("is empty when RLS shows the caller nothing", async () => {
    const { store } = memoryStore([]);
    expect((await listLibraryPhotos(deps(store).deps)).body).toEqual({
      photos: [],
    });
  });
});

describe("createLibraryPhoto", () => {
  it("records a finalized photo with its album, thumbnail and audit entry", async () => {
    const memory = memoryStore();
    const { deps: d, audits } = deps(memory.store);
    const result = await createLibraryPhoto(
      { key: KEY, fileName: " nairobi.jpg ", album: "Nairobi" },
      d,
    );
    expect(result).toEqual({ status: 200, body: { id: ID } });
    expect(memory.inserted).toEqual([
      {
        storage_key: KEY,
        mime: "image/jpeg",
        size_bytes: 4,
        file_name: "nairobi.jpg",
        album: "Nairobi",
        uploaded_by: USER,
      },
    ]);
    expect(
      memory.library.get("thumbs/3f8a7c1e-2b4d-4e6f-8a9b-0c1d2e3f4a5b.jpg"),
    ).toEqual(new Uint8Array([9]));
    expect(audits).toEqual([
      {
        actorId: USER,
        action: "library.upload",
        entity: "library_photos",
        entityId: ID,
      },
    ]);
  });

  it("records a photo with no album", async () => {
    const memory = memoryStore();
    await createLibraryPhoto(
      { key: KEY, fileName: "a.jpg" },
      deps(memory.store).deps,
    );
    expect(memory.inserted[0]?.album).toBeNull();
  });

  it.each([
    ["a client path", { key: "documents/secret.jpg", fileName: "a.jpg" }],
    ["a pending key", { key: `pending/${KEY}`, fileName: "a.jpg" }],
    ["a thumbnail key", { key: `thumbs/${KEY}`, fileName: "a.jpg" }],
  ])("refuses %s", async (_, body) => {
    const memory = memoryStore();
    const result = await createLibraryPhoto(body, deps(memory.store).deps);
    expect(result.status).toBe(400);
    expect(memory.inserted).toEqual([]);
  });

  it("refuses a photo already recorded", async () => {
    const memory = memoryStore([row()]);
    const result = await createLibraryPhoto(
      { key: KEY, fileName: "a.jpg" },
      deps(memory.store).deps,
    );
    expect(result.status).toBe(409);
    expect(result.body).toMatchObject({ error: { code: "conflict" } });
  });

  it("refuses a key with no file", async () => {
    const memory = memoryStore();
    memory.library.clear();
    const result = await createLibraryPhoto(
      { key: KEY, fileName: "a.jpg" },
      deps(memory.store).deps,
    );
    expect(result.status).toBe(404);
  });

  it("refuses bytes that aren't an image, records nothing, and removes the upload", async () => {
    const memory = memoryStore();
    const broken: LibraryImages = {
      ...fakeImages,
      thumbnail: async () => Promise.reject(new Error("bad")),
    };
    const result = await createLibraryPhoto(
      { key: KEY, fileName: "a.jpg" },
      deps(memory.store, broken).deps,
    );
    expect(result.status).toBe(415);
    expect(memory.inserted).toEqual([]);
    expect(memory.library.size).toBe(0);
  });

  it("keeps the upload, and logs its key, when the row can't be written", async () => {
    // Another request may still record the same key: removing the file could
    // take it from under that row.
    const memory = memoryStore();
    memory.store.insert = async () =>
      Promise.reject(new Error("insert failed"));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(
      createLibraryPhoto(
        { key: KEY, fileName: "a.jpg" },
        deps(memory.store).deps,
      ),
    ).rejects.toThrow("insert failed");
    expect(memory.library.has(KEY)).toBe(true);
    expect(memory.library.has(THUMB)).toBe(false);
    expect(String(logged.mock.calls[0]?.[0])).toContain(KEY);
    logged.mockRestore();
  });

  it("answers 409 and touches no file when another request records the key after the first check", async () => {
    const rows: Row[] = [];
    const memory = memoryStore(rows);
    const insert = memory.store.insert;
    memory.store.insert = async (fields) => {
      rows.push(row()); // the other request's row lands between our check and our insert
      return insert(fields);
    };
    memory.library.set(THUMB, new Uint8Array([5]));
    const { deps: d, audits } = deps(memory.store);
    const result = await createLibraryPhoto({ key: KEY, fileName: "a.jpg" }, d);
    expect(result).toMatchObject({
      status: 409,
      body: { error: { code: "conflict" } },
    });
    expect(memory.library.get(KEY)).toEqual(BYTES);
    expect(memory.library.get(THUMB)).toEqual(new Uint8Array([5]));
    expect(audits).toEqual([]);
  });

  it("keeps the recorded photo when only its thumbnail fails", async () => {
    const memory = memoryStore();
    memory.store.putThumb = async () =>
      Promise.reject(new Error("storage down"));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const { deps: d, audits } = deps(memory.store);
    expect(
      await createLibraryPhoto({ key: KEY, fileName: "a.jpg" }, d),
    ).toEqual({ status: 200, body: { id: ID } });
    expect(memory.library.has(KEY)).toBe(true);
    expect(audits).toHaveLength(1);
    expect(String(logged.mock.calls[0]?.[0])).toContain(THUMB);
    logged.mockRestore();
  });

  it("still answers 415 when removing an unreadable upload fails", async () => {
    const memory = memoryStore();
    const broken: LibraryImages = {
      ...fakeImages,
      thumbnail: async () => Promise.reject(new Error("bad")),
    };
    memory.store.removeLibrary = async () =>
      Promise.reject(new Error("remove failed"));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await createLibraryPhoto(
      { key: KEY, fileName: "a.jpg" },
      deps(memory.store, broken).deps,
    );
    expect(result.status).toBe(415);
    expect(String(logged.mock.calls[0]?.[0])).toContain(KEY);
    logged.mockRestore();
  });
});

describe("updateLibraryPhoto", () => {
  it("moves a photo to another album, or out of every album", async () => {
    const rows = [row()];
    const memory = memoryStore(rows);
    const { deps: d, audits } = deps(memory.store);
    expect(
      (await updateLibraryPhoto({ id: ID, album: "Aden 2024" }, d)).status,
    ).toBe(200);
    expect(rows[0]?.album).toBe("Aden 2024");
    expect((await updateLibraryPhoto({ id: ID, album: null }, d)).status).toBe(
      200,
    );
    expect(rows[0]?.album).toBeNull();
    expect(audits.map((entry) => entry.action)).toEqual([
      "library.move",
      "library.move",
    ]);
  });

  it("answers 404 for a missing photo and 400 for an empty album", async () => {
    const memory = memoryStore([]);
    expect(
      (
        await updateLibraryPhoto(
          { id: ID, album: "A" },
          deps(memory.store).deps,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await updateLibraryPhoto(
          { id: ID, album: " " },
          deps(memory.store).deps,
        )
      ).status,
    ).toBe(400);
  });
});

describe("copyLibraryPhotoToPublic", () => {
  it("copies the cleaned photo to public-media under a new key", async () => {
    const memory = memoryStore([row()]);
    const { deps: d, audits } = deps(memory.store);
    const result = await copyLibraryPhotoToPublic(ID, d);
    expect(result).toEqual({ status: 200, body: { key: `${NEW_UUID}.jpg` } });
    expect(memory.media.get(`${NEW_UUID}.jpg`)).toEqual({
      bytes: new Uint8Array([7, 7]),
      mime: "image/jpeg",
    });
    expect(memory.library.get(KEY)).toEqual(BYTES);
    expect(audits).toEqual([
      {
        actorId: USER,
        action: "library.use",
        entity: "library_photos",
        entityId: ID,
      },
    ]);
  });

  it("keeps a PNG a PNG", async () => {
    const pngKey = KEY.replace(".jpg", ".png");
    const memory = memoryStore([row({ key: pngKey, mime: "image/png" })]);
    memory.library.set(pngKey, BYTES);
    const result = await copyLibraryPhotoToPublic(ID, deps(memory.store).deps);
    expect(result.body).toEqual({ key: `${NEW_UUID}.png` });
  });

  it("takes the public copy down when the audit entry can't be written", async () => {
    const memory = memoryStore([row()]);
    const d = {
      ...deps(memory.store).deps,
      audit: async () => Promise.reject(new Error("audit failed")),
    };
    await expect(copyLibraryPhotoToPublic(ID, d)).rejects.toThrow(
      "audit failed",
    );
    expect(memory.media.size).toBe(0);
  });

  it.each([["not-a-uuid"], ["223e4567-e89b-42d3-a456-426614174000"]])(
    "answers 404 for %s",
    async (id) => {
      const memory = memoryStore([row()]);
      expect(
        (await copyLibraryPhotoToPublic(id, deps(memory.store).deps)).status,
      ).toBe(404);
      expect(memory.media.size).toBe(0);
    },
  );
});

describe("sharpImages", () => {
  async function photoWithGps() {
    return new Uint8Array(
      await sharp({
        create: { width: 4000, height: 3000, channels: 3, background: "#7a5" },
      })
        .jpeg()
        .withExif({
          IFD0: { Make: "PhoneCo", Model: "X1" },
          IFD3: { GPSLatitudeRef: "N" },
        })
        .toBuffer(),
    );
  }

  it("makes a small JPEG thumbnail", async () => {
    const thumb = await sharpImages.thumbnail(await photoWithGps());
    const meta = await sharp(thumb).metadata();
    expect(meta.format).toBe("jpeg");
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBe(THUMB_MAX_EDGE);
  });

  it("drops EXIF and GPS from a public copy, and caps its size", async () => {
    const source = await photoWithGps();
    expect((await sharp(source).metadata()).exif).toBeDefined();
    const clean = await sharpImages.clean(source, "image/jpeg");
    const meta = await sharp(clean).metadata();
    expect(meta.exif).toBeUndefined();
    expect(meta.width).toBe(PUBLIC_MAX_EDGE);
  });

  it("refuses bytes that aren't an image", async () => {
    await expect(
      sharpImages.thumbnail(new Uint8Array([1, 2, 3])),
    ).rejects.toThrow();
  });
});

describe("handleLibraryRequest", () => {
  function routeDeps(granted: Permission[], userId: string | null = USER) {
    const permission: PermissionDeps = {
      getUserId: async () => userId,
      hasPermission: async (key) => granted.includes(key),
    };
    const createStore = vi.fn(() => memoryStore([row()]).store);
    const value: LibraryRouteDeps = {
      permission,
      createStore,
      images: fakeImages,
      audit: async () => {},
    };
    return { value, createStore };
  }

  const request = (method: string, body?: unknown) =>
    new Request("https://example.test/api/admin/library", {
      method,
      headers: { referer: "https://example.test/en/dashboard" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  it("lists the library with content.manage", async () => {
    const { value } = routeDeps([PERMISSIONS.CONTENT_MANAGE]);
    const response = await handleLibraryRequest(
      request("GET"),
      "collection",
      undefined,
      value,
    );
    expect(response.status).toBe(200);
    expect(
      ((await response.json()) as { photos: unknown[] }).photos,
    ).toHaveLength(1);
  });

  it.each([
    ["GET", "collection", undefined],
    ["POST", "collection", { key: KEY, fileName: "a.jpg" }],
    ["PATCH", "collection", { id: ID, album: null }],
    ["POST", "use", undefined],
  ] as const)(
    "refuses %s %s without content.manage, before touching Storage",
    async (method, action, body) => {
      const { value, createStore } = routeDeps([PERMISSIONS.DOCUMENTS_MANAGE]);
      const response = await handleLibraryRequest(
        request(method, body),
        action,
        ID,
        value,
      );
      expect(response.status).toBe(403);
      expect(createStore).not.toHaveBeenCalled();
    },
  );

  it("refuses a signed-out caller", async () => {
    const { value, createStore } = routeDeps(
      [PERMISSIONS.CONTENT_MANAGE],
      null,
    );
    const response = await handleLibraryRequest(
      request("GET"),
      "collection",
      undefined,
      value,
    );
    expect(response.status).toBe(401);
    expect(createStore).not.toHaveBeenCalled();
  });

  it("uses a photo by its id", async () => {
    const { value } = routeDeps([PERMISSIONS.CONTENT_MANAGE]);
    const response = await handleLibraryRequest(
      request("POST"),
      "use",
      ID,
      value,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      key: expect.stringMatching(/^[0-9a-f-]{36}\.jpg$/),
    });
  });
});
