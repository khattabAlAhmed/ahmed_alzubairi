import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { createLibraryStore } from "./store";

type Client = Parameters<typeof createLibraryStore>[0];

const photo = (n: number) => ({
  id: `id-${n}`,
  mime: "image/jpeg",
  size_bytes: 1,
  file_name: `${n}.jpg`,
  album: null,
  created_at: "2026-12-07T00:00:00Z",
});

/** A user client whose list answers at most `cap` rows, like the Data API's `max_rows`. */
function userClient(total: number, cap: number) {
  const rows = Array.from({ length: total }, (_, n) => photo(n));
  const ranges: [number, number][] = [];
  const query = {
    select: () => query,
    order: () => query,
    range: async (from: number, to: number) => {
      ranges.push([from, to]);
      return { data: rows.slice(from, Math.min(to + 1, from + cap)), error: null };
    },
  };
  const client = { from: () => query } as unknown as SupabaseClient;
  return { client: client as Client, ranges };
}

/** A service client whose key reads answer at most `cap` rows, like `max_rows`. */
function serviceClient(cap = 1000) {
  const inCalls: string[][] = [];
  const signCalls: string[][] = [];
  const client = {
    from: () => ({
      select: () => ({
        in: (_: string, ids: string[]) => {
          const query = {
            order: () => query,
            range: async (from: number, to: number) => {
              if (from === 0) inCalls.push(ids);
              const rows = ids.map((id) => ({ id, storage_key: `${id}.jpg` }));
              return { data: rows.slice(from, Math.min(to + 1, from + cap)), error: null };
            },
          };
          return query;
        },
      }),
    }),
    storage: {
      from: () => ({
        createSignedUrls: async (keys: string[]) => {
          signCalls.push(keys);
          return { data: keys.map((path) => ({ path, signedUrl: `https://s/${path}`, error: null })), error: null };
        },
      }),
    },
  } as unknown as SupabaseClient;
  return { client: client as Client, inCalls, signCalls };
}

describe("createLibraryStore", () => {
  it("lists every photo, page after page, even when the server caps answers below the page size", async () => {
    const user = userClient(1234, 300);
    const store = createLibraryStore(user.client, serviceClient().client);
    const photos = await store.list();
    expect(photos).toHaveLength(1234);
    expect(new Set(photos.map((p) => p.id)).size).toBe(1234);
    expect(photos[0]).toEqual({
      id: "id-0",
      mime: "image/jpeg",
      sizeBytes: 1,
      fileName: "0.jpg",
      album: null,
      createdAt: "2026-12-07T00:00:00Z",
    });
    // Each page starts where the last one ended; the last request comes back empty.
    expect(user.ranges.at(-1)?.[0]).toBe(1234);
  });

  it("reads keys and signs URLs in batches of 100, keeping the order asked for", async () => {
    const service = serviceClient();
    const store = createLibraryStore(userClient(0, 1).client, service.client);
    const ids = Array.from({ length: 250 }, (_, n) => `id-${n}`);
    const keys = await store.keysOf(ids);
    expect(keys.size).toBe(250);
    expect(service.inCalls.map((batch) => batch.length)).toEqual([100, 100, 50]);
    const urls = await store.sign([...keys.values()].toReversed(), 600);
    expect(urls[0]).toBe("https://s/id-249.jpg");
    expect(service.signCalls.map((batch) => batch.length)).toEqual([100, 100, 50]);
  });

  it("reads every key even when the server caps answers below the batch size", async () => {
    const store = createLibraryStore(userClient(0, 1).client, serviceClient(30).client);
    const ids = Array.from({ length: 250 }, (_, n) => `id-${n}`);
    const keys = await store.keysOf(ids);
    expect(keys.size).toBe(250);
    expect(keys.get("id-249")).toBe("id-249.jpg");
  });

  it("answers null for a key another row already holds, and throws on any other error", async () => {
    const answer = (code: string) =>
      ({
        from: () => ({
          insert: () => ({ select: () => ({ single: async () => ({ data: null, error: { code, message: code } }) }) }),
        }),
      }) as unknown as Client;
    const row = { storage_key: "k.jpg", mime: "image/jpeg" as const, size_bytes: 1, file_name: "a.jpg", album: null, uploaded_by: "u" };
    expect(await createLibraryStore(userClient(0, 1).client, answer("23505")).insert(row)).toBeNull();
    await expect(createLibraryStore(userClient(0, 1).client, answer("42501")).insert(row)).rejects.toThrow("42501");
  });

  it("signs nothing for an empty library", async () => {
    const service = serviceClient();
    const store = createLibraryStore(userClient(0, 1).client, service.client);
    expect(await store.sign([], 600)).toEqual([]);
    expect(service.signCalls).toEqual([]);
    vi.restoreAllMocks();
  });
});
