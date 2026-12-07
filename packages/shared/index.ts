import type { Locale } from "./enums";

export const SITE_NAME = "Ahmed Alzubairi";

/** The name in Arabic, shown on the Arabic site (product owner, Dec 2026). */
export const SITE_NAME_AR = "أحمد الزبيري";

/** The site name a reader sees in this language. */
export function siteName(locale: Locale): string {
  return locale === "ar" ? SITE_NAME_AR : SITE_NAME;
}

export * from "./enums";
export * from "./errors";
export * from "./limits";
export * from "./permissions";
export * from "./profile";
export * from "./content";
export * from "./home-sections";
export * from "./publishing";
export * from "./cache-tags";
export * from "./settings";
export * from "./fields";
export * from "./audit";
export * from "./email";
export * from "./lists";
export * from "./routes";
export * from "./routes-client";
export * from "./routes-public";
export * from "./routes-system";
export * from "./routes-team";
export * from "./uploads";
export * from "./library";
