import { describe, expect, it } from "vitest";
import { DOCUMENT_YEAR_MAX, DOCUMENT_YEAR_MIN, MAX_SHORT_TEXT_LENGTH } from "./limits";
import { createDocumentSchema, documentYearSchema, updateDocumentSchema } from "./routes-team";

const created = {
  category: "thank_you_letter",
  titleAr: "شكر",
  titleEn: "Thanks",
  accessMode: "view",
  status: "draft",
  key: "k.pdf",
};
const ID = "123e4567-e89b-42d3-a456-426614174000";

describe("document issuer and year (§6.12)", () => {
  it("takes a year in range, or null", () => {
    for (const year of [DOCUMENT_YEAR_MIN, 2023, DOCUMENT_YEAR_MAX, null]) {
      expect(documentYearSchema.safeParse(year).success, String(year)).toBe(true);
    }
    for (const year of [DOCUMENT_YEAR_MIN - 1, DOCUMENT_YEAR_MAX + 1, 2020.5, "2020"]) {
      expect(documentYearSchema.safeParse(year).success, String(year)).toBe(false);
    }
  });

  it("creates without them, and trims an issuer", () => {
    expect(createDocumentSchema.safeParse(created).success).toBe(true);
    const parsed = createDocumentSchema.parse({ ...created, issuerAr: " جهة ", issuerEn: null, year: 2022 });
    expect(parsed).toMatchObject({ issuerAr: "جهة", issuerEn: null, year: 2022 });
  });

  it("refuses an empty or too long issuer", () => {
    for (const issuerEn of ["  ", "a".repeat(MAX_SHORT_TEXT_LENGTH + 1)]) {
      expect(createDocumentSchema.safeParse({ ...created, issuerEn }).success).toBe(false);
    }
  });

  it("an edit may change only the year, or clear it", () => {
    expect(updateDocumentSchema.safeParse({ id: ID, year: 2020 }).success).toBe(true);
    expect(updateDocumentSchema.safeParse({ id: ID, year: null, issuerAr: null }).success).toBe(true);
    expect(updateDocumentSchema.safeParse({ id: ID }).success).toBe(false);
  });
});
