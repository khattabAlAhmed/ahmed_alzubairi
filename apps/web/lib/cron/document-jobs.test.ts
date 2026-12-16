import { afterEach, describe, expect, it, vi } from "vitest";
import { createServiceClient } from "@/lib/supabase/service";
import { deleteOldViewCopies, DOCUMENT_JOBS, expireDocumentGrants, VIEW_COPY_PAGE_SIZE } from "./document-jobs";

// Documents & certificates is removed from the app, but these two jobs stay
// until the tables and buckets are dropped: grants keep expiring, and every
// watermarked copy (it carries a client's name) is still deleted within an hour.

vi.mock("@/lib/supabase/service", () => ({ createServiceClient: vi.fn() }));

afterEach(() => {
  vi.clearAllMocks();
});

describe("expireDocumentGrants (hourly)", () => {
  it("is in the document jobs, by name", () => {
    expect(DOCUMENT_JOBS.map((job) => job.name)).toContain("expireDocumentGrants");
  });

  it("calls expire_document_grants", async () => {
    const rpc = vi.fn(async () => ({ data: 2, error: null }));
    vi.mocked(createServiceClient).mockReturnValue({ rpc } as never);
    await expireDocumentGrants();
    expect(rpc).toHaveBeenCalledWith("expire_document_grants");
  });

  it("throws the code only when the call fails", async () => {
    const rpc = vi.fn(async () => ({ data: null, error: { code: "57014", message: "row data here" } }));
    vi.mocked(createServiceClient).mockReturnValue({ rpc } as never);
    await expect(expireDocumentGrants()).rejects.toThrow("expire_document_grants failed (57014)");
    await expect(expireDocumentGrants()).rejects.not.toThrow(/row data/);
  });
});

describe("deleteOldViewCopies (hourly)", () => {
  const NOW = new Date("2026-11-14T12:00:00.000Z");
  const object = (name: string, minutesAgo: number) => ({
    id: name,
    name,
    created_at: new Date(NOW.getTime() - minutesAgo * 60_000).toISOString(),
  });

  function fakeStorage(pages: ReturnType<typeof object>[][]) {
    const removed: string[][] = [];
    let call = 0;
    const bucket = {
      list: vi.fn(async () => ({ data: pages[call++] ?? [], error: null })),
      remove: vi.fn(async (names: string[]) => {
        removed.push(names);
        return { data: [], error: null };
      }),
    };
    vi.mocked(createServiceClient).mockReturnValue({ storage: { from: vi.fn(() => bucket) } } as never);
    return { bucket, removed };
  }

  it("is in the document jobs", () => {
    expect(DOCUMENT_JOBS.map((job) => job.name)).toContain("deleteOldViewCopies");
  });

  it("deletes copies older than an hour and keeps the rest", async () => {
    const { bucket, removed } = fakeStorage([[object("a.pdf", 120), object("b.png", 61), object("c.pdf", 59), object("d.pdf", 1)]]);
    await deleteOldViewCopies(NOW);
    expect(removed).toEqual([["a.pdf", "b.png"]]);
    expect(bucket.list).toHaveBeenCalledTimes(1);
    expect(bucket.list).toHaveBeenCalledWith("", {
      limit: VIEW_COPY_PAGE_SIZE,
      sortBy: { column: "created_at", order: "asc" },
    });
  });

  it("reads another page only while a whole page was old", async () => {
    const full = Array.from({ length: VIEW_COPY_PAGE_SIZE }, (_, i) => object(`old-${i}.pdf`, 90));
    const { bucket, removed } = fakeStorage([full, [object("last.pdf", 80), object("new.pdf", 5)]]);
    await deleteOldViewCopies(NOW);
    expect(bucket.list).toHaveBeenCalledTimes(2);
    expect(removed[0]).toHaveLength(VIEW_COPY_PAGE_SIZE);
    expect(removed[1]).toEqual(["last.pdf"]);
  });

  it("deletes nothing when every copy is young", async () => {
    const { removed } = fakeStorage([[object("new.pdf", 10)]]);
    await deleteOldViewCopies(NOW);
    expect(removed).toEqual([]);
  });

  it("throws a short code when the list fails", async () => {
    const bucket = { list: vi.fn(async () => ({ data: null, error: { name: "StorageApiError", message: "row data" } })), remove: vi.fn() };
    vi.mocked(createServiceClient).mockReturnValue({ storage: { from: () => bucket } } as never);
    await expect(deleteOldViewCopies(NOW)).rejects.toThrow("document-views list failed (StorageApiError)");
  });
});
