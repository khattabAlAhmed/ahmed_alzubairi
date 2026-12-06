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

  it("keeps the approved letter text and drops its placeholder tag", async () => {
    const { rows } = await db.owner.query<{ content_ar: { isPlaceholder: boolean; paragraphs: string[] } }>(
      "select content_ar from public.home_sections where key = 'letter'",
    );
    expect(rows[0]?.content_ar.isPlaceholder).toBe(false);
    expect(rows[0]?.content_ar.paragraphs[2]).toBe("إن كان عندك ما يقلقك، فاكتب لي. سأقرأ رسالتك بنفسي.");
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
