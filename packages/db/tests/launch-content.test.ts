import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { homeSectionContentSchemas, settingValueSchemas, type HomeSectionKey, type SettingKey } from "../../shared/index";
import { createTestDb, type TestDb } from "../supabase-pglite";

/**
 * The launch content seed (supabase/seed/launch-content.sql): it runs on top
 * of the dev seed, twice, and leaves only real content published, in shapes
 * the app accepts.
 */

const seed = (name: string) => readFileSync(new URL(`../../../supabase/seed/${name}`, import.meta.url), "utf8");

let db: TestDb;

beforeAll(async () => {
  db = await createTestDb();
  await db.owner.exec(seed("dev-content.sql"));
  await db.owner.exec(seed("launch-content.sql"));
  await db.owner.exec(seed("launch-content.sql"));
});

afterAll(async () => {
  await db.close();
});

const published = async (table: string) =>
  (await db.owner.query<{ id: string }>(`select id::text as id from public.${table} where status = 'published'`)).rows;

describe("launch content seed", () => {
  it.each([
    "home_stats",
    "timeline_items",
    "expertise_areas",
    "services",
    "projects",
    "faqs",
    "partners",
    "testimonials",
    "posts",
    "resources",
    "media_items",
    "courses",
    "documents",
  ])("leaves no made-up row published in %s", async (table) => {
    const rows = await published(table);
    expect(rows.filter((row) => row.id.startsWith("de5eed00-"))).toEqual([]);
  });

  it("publishes no testimonial or logo: no consent has been recorded yet", async () => {
    expect(await published("testimonials")).toEqual([]);
    expect(await published("partners")).toEqual([]);
  });

  it("publishes no FAQ about documents: the feature is removed (owner's decision, 2026-12-14)", async () => {
    const { rows } = await db.owner.query<{ id: string }>(
      "select id from public.faqs where category = 'documents' and status = 'published'",
    );
    expect(rows).toEqual([]);
  });

  it("gives every home section content the app's schema accepts", async () => {
    const { rows } = await db.owner.query<{ key: HomeSectionKey; content_ar: unknown; content_en: unknown; status: string }>(
      "select key, content_ar, content_en, status from public.home_sections order by position",
    );
    expect(rows.map((row) => row.key)).toHaveLength(13);
    for (const row of rows) {
      expect(row.status, row.key).toBe("published");
      for (const content of [row.content_ar, row.content_en]) {
        expect(homeSectionContentSchemas[row.key].safeParse(content).success, row.key).toBe(true);
      }
    }
  });

  it("sets the values-led letter in his voice, with no placeholder tag (Ahmed's review, 2026-12-06)", async () => {
    const { rows } = await db.owner.query<{
      content_ar: { isPlaceholder: boolean; paragraphs: string[] };
      content_en: { isPlaceholder: boolean; paragraphs: string[] };
    }>("select content_ar, content_en from public.home_sections where key = 'letter'");
    expect(rows[0]?.content_ar.isPlaceholder).toBe(false);
    expect(rows[0]?.content_en.isPlaceholder).toBe(false);
    expect(rows[0]?.content_ar.paragraphs[0]).toMatch(/^أؤمن بأن التغيير الذي يملكه الناس/);
    expect(rows[0]?.content_ar.paragraphs[2]).toMatch(/أقرأ كل رسالة بنفسي\.$/);
    expect(rows[0]?.content_en.paragraphs).toHaveLength(3);
  });

  it("writes every number in Western digits (Ahmed's review, 2026-12-06)", async () => {
    expect(seed("launch-content.sql")).not.toMatch(/[٠-٩٬٫٪]/);
  });

  it("shows the milestones newest first, and hides the reading and newsletter blocks until there is something to read", async () => {
    const { rows: stats } = await db.owner.query<{ value: string }>(
      "select value from public.home_stats where status = 'published' and id::text like 'a4ed0000-%' order by position",
    );
    expect(stats.map((row) => row.value)).toEqual(["2026", "2023", "2022", "2020", "2020 –"]);
    const { rows: hidden } = await db.owner.query<{ key: string }>(
      "select key from public.home_sections where not is_visible order by key",
    );
    expect(hidden.map((row) => row.key)).toEqual(["latest", "newsletter"]);
  });

  it("keeps the bachelor's degree, and anything that gives away his age, off the site (Ahmed, 2026-12-14)", async () => {
    const { rows } = await db.owner.query<{ status: string }>(
      "select status from public.timeline_items where id = 'a4ed0000-0000-4000-8000-000000000310'",
    );
    expect(rows[0]?.status).toBe("draft");
    const { rows: shown } = await db.owner.query<{ row: string }>(`
      select t::text as row from public.timeline_items t where status = 'published'
      union all select t::text from public.home_stats t where status = 'published'
      union all select t::text from public.home_sections t where status = 'published'
      union all select t::text from public.pages t where status = 'published'
      union all select t::text from public.site_settings t`);
    for (const { row } of shown) {
      expect(row).not.toMatch(/بكالوريوس|bachelor|\bBA in\b|العمر|عمره|مواليد|تاريخ الميلاد|years old|date of birth|\bborn\b/i);
    }
  });

  it("gives every site setting a value the app's schema accepts", async () => {
    const { rows } = await db.owner.query<{ key: SettingKey; value: unknown }>("select key, value from public.site_settings");
    for (const row of rows) {
      expect(settingValueSchemas[row.key].safeParse(row.value).success, row.key).toBe(true);
    }
  });

  it("publishes the about, privacy and terms pages in both languages", async () => {
    const { rows } = await db.owner.query<{ key: string; status: string; body_ar: unknown; body_en: unknown }>(
      "select key, status, body_ar, body_en from public.pages order by key",
    );
    expect(rows.map((row) => [row.key, row.status])).toEqual([
      ["about", "published"],
      ["privacy", "published"],
      ["terms", "published"],
    ]);
    for (const row of rows) expect(row.body_ar && row.body_en).toBeTruthy();
  });
});
