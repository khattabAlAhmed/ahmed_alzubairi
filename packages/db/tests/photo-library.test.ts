import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PERMISSIONS } from "../../shared/index";
import { UPLOAD_TARGET_RULES } from "../../shared/uploads";
import { createTestDb, type TestDb } from "../supabase-pglite";
import { readSection7Columns } from "./section7";

/**
 * The photo library (§6.27): a private bucket, and a table only the team with
 * content.manage reads, never its storage keys. Writes are the server's.
 */

const KEY = "123e4567-e89b-42d3-a456-426614174000.jpg";
const READABLE = ["id", "mime", "size_bytes", "file_name", "album", "created_at"];

let db: TestDb;

async function addProfile(clerkUserId: string, roleKey: string | null) {
  await db.owner.query(
    `insert into public.profiles
       (clerk_user_id, full_name, email, phone, timezone, terms_accepted_at, status, role_id)
     values ($1, 'Test', $1 || '@example.com', '+966500000000', 'Asia/Riyadh', now(), 'active',
       (select id from public.roles where key = $2))`,
    [clerkUserId, roleKey],
  );
}

const insertPhoto = (fields: Record<string, unknown> = {}) => {
  const row = {
    storage_key: KEY,
    mime: "image/jpeg",
    size_bytes: 1000,
    file_name: "photo.jpg",
    album: "Nairobi summit",
    ...fields,
  };
  const columns = Object.keys(row);
  return db.owner.query(
    `insert into public.library_photos (${columns.join(", ")})
     values (${columns.map((_, i) => `$${i + 1}`).join(", ")})`,
    Object.values(row),
  );
};

beforeAll(async () => {
  db = await createTestDb();
  await db.owner.query(
    "insert into public.roles (key, name_ar, name_en) values ('content_only', 'x', 'x')",
  );
  await db.owner.query(
    `insert into public.role_permissions (role_id, permission)
     select id, $1 from public.roles where key = 'content_only'`,
    [PERMISSIONS.CONTENT_MANAGE],
  );
  await addProfile("content_user", "content_only");
  await addProfile("client", null);
  await insertPhoto({ uploaded_by: "content_user" });
}, 60_000);

afterAll(async () => {
  await db.close();
});

describe("the library bucket", () => {
  it("is private, with the library upload target's limits", async () => {
    const { rows } = await db.owner.query<{
      public: boolean;
      file_size_limit: string | number;
      allowed_mime_types: string[];
    }>("select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'library'");
    const rule = UPLOAD_TARGET_RULES.library;
    expect(rule.bucket).toBe("library");
    expect(rows[0]?.public).toBe(false);
    expect(Number(rows[0]?.file_size_limit)).toBe(rule.maxBytes);
    expect(rows[0]?.allowed_mime_types.toSorted()).toEqual([...rule.mimes].toSorted());
  });
});

describe("library_photos", () => {
  it("has the columns in §7", async () => {
    const section = readSection7Columns("**Photo library**", "**Access control:**");
    const { rows } = await db.owner.query<{ column_name: string }>(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'library_photos'`,
    );
    expect(rows.map((row) => row.column_name).toSorted()).toEqual(
      [...(section.library_photos ?? [])].toSorted(),
    );
  });

  it.each([
    ["a client-made path", { storage_key: "../documents/secret.jpg" }, "storage_key_check"],
    ["a folder in the key", { storage_key: `pending/${KEY}` }, "storage_key_check"],
    ["a PDF", { mime: "application/pdf" }, "mime_check"],
    ["an empty file", { size_bytes: 0 }, "size_bytes_check"],
    ["a file over 10 MB", { size_bytes: 10485761 }, "size_bytes_check"],
    ["an album over 200 characters", { album: "a".repeat(201) }, "album_check"],
    ["an empty album", { album: "" }, "album_check"],
  ])("refuses %s", async (_, fields, check) => {
    await expect(
      insertPhoto({ storage_key: "123e4567-e89b-42d3-a456-426614174001.png", ...fields }),
    ).rejects.toThrow(new RegExp(`library_photos_${check}`));
  });

  it("refuses a storage key used twice", async () => {
    await expect(insertPhoto()).rejects.toThrow(/library_photos_storage_key_key/);
  });

  it("takes a photo with no album", async () => {
    await insertPhoto({ storage_key: "123e4567-e89b-42d3-a456-426614174002.png", mime: "image/png", album: null });
    const { rows } = await db.owner.query("select id from public.library_photos where album is null");
    expect(rows).toHaveLength(1);
  });
});

describe("who can read the library", () => {
  it("the public role reads nothing", async () => {
    await expect(
      db.runAs("anon", null, (tx) => tx.query("select id from public.library_photos")),
    ).rejects.toThrow(/permission denied/);
  });

  it("a signed-in client without content.manage reads no row", async () => {
    const rows = await db.runAs("authenticated", "client", async (tx) =>
      (await tx.query("select id from public.library_photos")).rows,
    );
    expect(rows).toEqual([]);
  });

  it("content.manage reads every row's listed columns", async () => {
    const rows = await db.runAs("authenticated", "content_user", async (tx) =>
      (await tx.query(`select ${READABLE.join(", ")} from public.library_photos`)).rows,
    );
    expect(rows).toHaveLength(2);
  });

  it.each(["storage_key", "uploaded_by"])("content.manage never reads %s", async (column) => {
    await expect(
      db.runAs("authenticated", "content_user", (tx) =>
        tx.query(`select ${column} from public.library_photos`),
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it.each([
    ["insert", `insert into public.library_photos (storage_key, mime, size_bytes, file_name)
                values ('123e4567-e89b-42d3-a456-426614174009.jpg', 'image/jpeg', 1, 'x.jpg')`],
    ["update", "update public.library_photos set album = 'x'"],
    ["delete", "delete from public.library_photos"],
  ])("content.manage can't %s rows directly", async (_, sql) => {
    await expect(
      db.runAs("authenticated", "content_user", (tx) => tx.query(sql)),
    ).rejects.toThrow(/permission denied/);
  });

  it("anyone signed in reads no library object from Storage", async () => {
    await db.owner.query(
      "insert into storage.objects (bucket_id, name) values ('library', $1)",
      [KEY],
    );
    const rows = await db.runAs("authenticated", "content_user", async (tx) =>
      (await tx.query("select name from storage.objects where bucket_id = 'library'")).rows,
    );
    expect(rows).toEqual([]);
  });
});
