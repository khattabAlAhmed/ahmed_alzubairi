import { describe, expect, it } from "vitest";
import { SITE_NAME, SITE_NAME_AR, siteName } from "./index";

describe("SITE_NAME", () => {
  it("is the placeholder site name", () => {
    expect(SITE_NAME).toBe("Ahmed Alzubairi");
  });
});

describe("siteName", () => {
  it("is the Arabic name on the Arabic site", () => {
    expect(siteName("ar")).toBe(SITE_NAME_AR);
    expect(SITE_NAME_AR).toBe("أحمد الزبيري");
  });

  it("is the Latin name on the English site", () => {
    expect(siteName("en")).toBe(SITE_NAME);
  });
});
