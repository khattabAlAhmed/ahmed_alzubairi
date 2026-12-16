// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MENU_NAV } from "./nav-items";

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
  it("holds the logo, the language and the Menu button only: no inline links, sign-in or request button (Portrait)", () => {
    render(<SiteHeader />);
    const header = screen.getByRole("banner");
    // Only the menu's navigation, hidden until it opens.
    expect(within(header).queryAllByRole("navigation")).toHaveLength(0);
    const menuButton = within(header).getByRole("button", { name: "openMenu" });
    expect(menuButton.closest(".hidden")).toBeNull();
    expect(within(header).queryByRole("button", { name: "consult" })).toBeNull();
    expect(within(header).queryByRole("link", { name: "contact" })).toBeNull();
  });

  it("stays at the top while the page scrolls", () => {
    render(<SiteHeader className={HEADER_STICKY} />);
    expect(classes(screen.getByRole("banner"))).toEqual(expect.arrayContaining(["sticky", "top-0"]));
  });

  it("puts the MobileMenu board's sections in the menu", () => {
    render(<SiteHeader />);
    const header = screen.getByRole("banner");
    // The menu panel is hidden until opened; its links are there either way.
    const [menu] = within(header).getAllByRole("navigation", { name: "mainLabel", hidden: true });
    const hrefs = within(menu!).getAllByRole("link", { hidden: true }).map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(MENU_NAV.map((item) => item.href));
  });

  it("shows the language switch at every width, even on phones", () => {
    render(<SiteHeader />);
    const header = screen.getByRole("banner");
    const [language] = within(header).getAllByRole("button", { name: "language" });
    expect(language?.closest(".hidden")).toBeNull();
  });

  it("leaves out links to optional sections until they're filled", () => {
    render(<SiteHeader filled={[]} />);
    const [menu] = within(screen.getByRole("banner")).getAllByRole("navigation", { name: "mainLabel", hidden: true });
    expect(within(menu!).getAllByRole("link", { hidden: true }).map((link) => link.getAttribute("href"))).toEqual([
      "/",
      "/about",
      "/expertise",
      "/projects",
      "/contact",
    ]);
  });
});
