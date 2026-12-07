import type { Messages } from "next-intl";

/**
 * A public section that can be empty. Its links show only once it has
 * something published in the page's language (Ahmed's review, 2026-12-06:
 * no link to an empty page). `getFilledSections` says which are filled.
 */
export type OptionalSection = "documents" | "blog" | "training" | "resources" | "media" | "clients" | "faq";

export const OPTIONAL_SECTIONS = [
  "documents",
  "blog",
  "training",
  "resources",
  "media",
  "clients",
  "faq",
] as const satisfies readonly OptionalSection[];

type NavItem<Label extends string> = { href: string; label: Label; section?: OptionalSection };

type NavLabel = keyof Messages["Nav"];
type AccountLabel = keyof Messages["Account"];

// Only sections with a page (nav-items.test.ts checks each one).

/**
 * The header's inline navigation on wide screens: four sections, then the
 * quiet contact link (the header draws it, see CONTACT_NAV). His name links
 * home.
 */
export const MAIN_NAV = [
  { href: "/about", label: "about" },
  { href: "/expertise", label: "expertise" },
  { href: "/projects", label: "projects" },
  { href: "/documents", label: "documentsShort", section: "documents" },
] as const satisfies readonly NavItem<NavLabel>[];

/** The contact link, last in the header and the menu. */
export const CONTACT_NAV = { href: "/contact", label: "contact" } as const satisfies NavItem<NavLabel>;

/** The phone menu's index of sections (the MobileMenu board). */
export const MENU_NAV = [
  { href: "/", label: "home" },
  { href: "/about", label: "about" },
  { href: "/expertise", label: "expertise" },
  { href: "/projects", label: "projects" },
  { href: "/documents", label: "documents", section: "documents" },
  { href: "/training", label: "training", section: "training" },
  { href: "/blog", label: "blog", section: "blog" },
  CONTACT_NAV,
] as const satisfies readonly NavItem<NavLabel>[];

/** The footer's first index: his work (the Footer board). */
const FOOTER_SITE = [
  { href: "/about", label: "about" },
  { href: "/expertise", label: "expertise" },
  { href: "/projects", label: "projects" },
  { href: "/clients", label: "clients", section: "clients" },
  { href: "/training", label: "training", section: "training" },
] as const satisfies readonly NavItem<NavLabel>[];

/** The footer's second index: what he shares. */
const FOOTER_KNOWLEDGE = [
  { href: "/blog", label: "blog", section: "blog" },
  { href: "/resources", label: "resources", section: "resources" },
  { href: "/media", label: "media", section: "media" },
  { href: "/documents", label: "documents", section: "documents" },
  { href: "/faq", label: "faq", section: "faq" },
] as const satisfies readonly NavItem<NavLabel>[];

export const FOOTER_GROUPS = [
  { label: "footerSite", items: FOOTER_SITE },
  { label: "footerKnowledge", items: FOOTER_KNOWLEDGE },
] as const satisfies readonly { label: NavLabel; items: readonly NavItem<NavLabel>[] }[];

/** Every section the footer reaches, with contact last. */
export const FOOTER_NAV = [
  ...FOOTER_SITE,
  ...FOOTER_KNOWLEDGE,
  CONTACT_NAV,
] as const satisfies readonly NavItem<NavLabel>[];

/**
 * The links to show: every link to a section that is always there, and a
 * link to an optional section only when it is filled.
 */
export function shownLinks<Item extends { href: string }>(items: readonly Item[], filled: readonly OptionalSection[]): Item[] {
  return items.filter((item) => {
    const section = "section" in item ? (item.section as OptionalSection) : undefined;
    return !section || filled.includes(section);
  });
}

export const ACCOUNT_NAV = [
  { href: "/account/consultations", label: "consultations" },
  { href: "/account/documents", label: "documents" },
  { href: "/account/courses", label: "courses" },
  { href: "/account/profile", label: "profile" },
] as const satisfies readonly NavItem<AccountLabel>[];

export const CONSULTATION_HREF = "/account/consultations";

/** The home link matches exactly; any other link also matches its sub-pages. */
export function isActivePath(pathname: string, href: string) {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
