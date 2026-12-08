// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MAIN_NAV, MENU_NAV } from "./nav-items";

vi.mock("next-intl", async (original) => ({
  ...(await original<typeof import("next-intl")>()),
  useTranslations: () => (key: string) => key,
  useLocale: () => "en",
}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key, getLocale: async () => "en" }));
vi.mock("@/lib/content", () => ({ getFilledSections: async () => [] }));
vi.mock("./auth-link", () => ({ AuthLink: () => null }));
vi.mock("./language-switch", () => ({ LanguageSwitch: () => <button type="button">language</button> }));
vi.mock("./consultation-button", () => ({ ConsultationButton: () => <button type="button">consult</button> }));
vi.mock("./theme-switch", () => ({ ThemeSwitch: () => null }));
vi.mock("./site-logo", () => ({
  SiteLogo: ({ className }: { className?: string }) => (
    <span data-testid="logo" className={className}>
      logo
    </span>
  ),
}));
vi.mock("./nav-link", () => ({
  NavLink: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

const { HeaderBar, HEADER_STICKY } = await import("./site-header");
const SiteHeader = HeaderBar;

afterEach(cleanup);

/** The responsive classes on an element, e.g. ["hidden", "2xl:block"]. */
const classes = (element: Element | null) => (element?.getAttribute("class") ?? "").split(/\s+/);

describe("SiteHeader", () => {
  it("shows the inline nav from 1280 px, where the menu button hides", () => {
    render(<SiteHeader />);
    const header = screen.getByRole("banner");
    const [inline] = within(header).getAllByRole("navigation", { name: "mainLabel" });
    expect(classes(inline)).toEqual(expect.arrayContaining(["hidden", "min-[80rem]:flex"]));

    const menuButton = within(header).getByRole("button", { name: "openMenu" });
    expect(classes(menuButton.parentElement)).toContain("min-[80rem]:hidden");
  });

  it("stays at the top while the page scrolls, opened by the 2px rule", () => {
    render(<SiteHeader className={HEADER_STICKY} />);
    expect(classes(screen.getByRole("banner"))).toEqual(expect.arrayContaining(["sticky", "top-0", "border-t-2"]));
  });

  it("lists the Header board's sections inline and the MobileMenu board's in the menu", () => {
    render(<SiteHeader />);
    const header = screen.getByRole("banner");
    // The menu panel is hidden until opened; its links are there either way.
    const [inline, menu] = within(header).getAllByRole("navigation", { name: "mainLabel", hidden: true });
    const hrefs = (nav: HTMLElement | undefined) =>
      within(nav!).getAllByRole("link", { hidden: true }).map((link) => link.getAttribute("href"));
    expect(hrefs(inline)).toEqual(MAIN_NAV.map((item) => item.href));
    expect(hrefs(menu)).toEqual(MENU_NAV.map((item) => item.href));
  });

  it("shows the language switch at every width, even on phones", () => {
    render(<SiteHeader />);
    const header = screen.getByRole("banner");
    const [language] = within(header).getAllByRole("button", { name: "language" });
    expect(language?.closest(".hidden")).toBeNull();
  });

  it("always shows a quiet contact link, even on phones, and keeps the request button in the menu", () => {
    render(<SiteHeader />);
    const header = screen.getByRole("banner");
    const contact = within(header).getAllByRole("link", { name: "contact" })[0];
    expect(contact?.getAttribute("href")).toBe("/contact");
    expect(contact?.closest(".hidden")).toBeNull();
    expect(within(header).queryByRole("button", { name: "consult" })).toBeNull();
  });

  it("leaves out the documents link until a document is published", () => {
    render(<SiteHeader filled={[]} />);
    const [inline] = within(screen.getByRole("banner")).getAllByRole("navigation", { name: "mainLabel" });
    expect(within(inline!).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/about",
      "/expertise",
      "/projects",
    ]);
  });

  it("keeps the site name on one line", () => {
    render(<SiteHeader />);
    // The name is the first span in SiteLogo's text column; the fields line under it may wrap.
    expect(classes(within(screen.getByRole("banner")).getByTestId("logo"))).toContain("sm:[&>span>span:first-child]:whitespace-nowrap");
  });
});
