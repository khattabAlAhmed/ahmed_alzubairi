import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DOCUMENT_YEAR_MAX, DOCUMENT_YEAR_MIN, MAX_SHORT_TEXT_LENGTH } from "../../shared/index";
import { createTestDb, type TestDb } from "../supabase-pglite";

/**
 * The document issuer and year migration: three nullable columns on
 * `documents`, with limits that match packages/shared, readable by whoever
 * already reads the row, and writable by nobody but the service role.
 */

let db: TestDb;

async function addProfile(clerkUserId: string, roleKey: string | null) {
  await db.owner.query(
    `insert into public.profiles
       (clerk_user_id, full_name, email, phone, timezone, terms_accepted_at, status, role_id)
     values ($1, 'Test', $1 || '@example.com', '+967770000000', 'Asia/Aden', now(), 'active',
       (select id from public.roles where key = $2))`,
    [clerkUserId, roleKey],
  );
}

beforeAll(async () => {
  db = await createTestDb();
  await db.owner.query(
    `insert into public.documents (category, title_ar, title_en, storage_key, mime, access_mode, status)
     values ('thank_you_letter', 'شكر', 'Thanks', 'documents/a.pdf', 'application/pdf', 'view', 'published')`,
  );
  await addProfile("admin", "admin");
  await addProfile("client", null);
}, 60_000);

afterAll(async () => {
  await db.close();
});

describe("documents issuer and year", () => {
  it("exist as nullable columns, and an existing row keeps working with them empty", async () => {
    const { rows: columns } = await db.owner.query<{ column_name: string; data_type: string; is_nullable: string }>(
      `select column_name, data_type, is_nullable from information_schema.columns
       where table_schema = 'public' and table_name = 'documents'
         and column_name in ('issuer_ar', 'issuer_en', 'year')
       order by column_name`,
    );
    expect(columns).toEqual([
      { column_name: "issuer_ar", data_type: "text", is_nullable: "YES" },
      { column_name: "issuer_en", data_type: "text", is_nullable: "YES" },
      { column_name: "year", data_type: "smallint", is_nullable: "YES" },
    ]);
    const { rows } = await db.owner.query("select issuer_ar, issuer_en, year from public.documents");
    expect(rows).toEqual([{ issuer_ar: null, issuer_en: null, year: null }]);
  });

  it("takes an issuer of the shared length and a year at either limit", async () => {
    const issuer = "a".repeat(MAX_SHORT_TEXT_LENGTH);
    for (const year of [DOCUMENT_YEAR_MIN, DOCUMENT_YEAR_MAX]) {
      await db.owner.query("update public.documents set issuer_ar = $1, issuer_en = $1, year = $2", [issuer, year]);
    }
    const { rows } = await db.owner.query<{ year: number }>("select year from public.documents");
    expect(rows[0]?.year).toBe(DOCUMENT_YEAR_MAX);
  });

  it.each(["issuer_ar", "issuer_en"])("refuses an empty or too long %s", async (column) => {
    for (const value of ["", "a".repeat(MAX_SHORT_TEXT_LENGTH + 1)]) {
      await expect(db.owner.query(`update public.documents set ${column} = $1`, [value])).rejects.toThrow(
        new RegExp(`documents_${column}_check`),
      );
    }
  });

  it.each([DOCUMENT_YEAR_MIN - 1, DOCUMENT_YEAR_MAX + 1])("refuses the year %i", async (year) => {
    await expect(db.owner.query("update public.documents set year = $1", [year])).rejects.toThrow(
      /documents_year_check/,
    );
  });

  it("the public role reads nothing", async () => {
    await expect(
      db.runAs("anon", null, (tx) => tx.query("select issuer_en, year from public.documents")),
    ).rejects.toThrow(/permission denied/);
  });

  it("a client without a grant reads no row; the admin reads the new columns", async () => {
    const client = await db.runAs("authenticated", "client", async (tx) =>
      (await tx.query("select issuer_en, year from public.documents")).rows,
    );
    expect(client).toEqual([]);
    const admin = await db.runAs("authenticated", "admin", async (tx) =>
      (await tx.query<{ year: number }>("select issuer_en, year from public.documents")).rows,
    );
    expect(admin.map((row) => row.year)).toEqual([DOCUMENT_YEAR_MAX]);
  });

  it("a signed-in user can't write them", async () => {
    await expect(
      db.runAs("authenticated", "admin", (tx) => tx.query("update public.documents set year = 2000")),
    ).rejects.toThrow(/permission denied/);
  });
});
