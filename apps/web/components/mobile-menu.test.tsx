// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MobileMenu, trapTab } from "./mobile-menu";
import { MENU_NAV } from "./nav-items";

vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key, useLocale: () => "en" }));
vi.mock("./nav-link", () => ({
  NavLink: ({ href, children, onClick }: { href: string; children: ReactNode; onClick?: () => void }) => (
    <a href={href} onClick={onClick}>
      {children}
    </a>
  ),
}));
vi.mock("./language-switch", () => ({ LanguageSwitch: () => <button type="button">language</button> }));
vi.mock("./theme-switch", () => ({ ThemeSwitch: () => <button type="button">theme</button> }));
vi.mock("./site-logo", () => ({ SiteLogo: () => <a href="#logo">logo</a> }));

// The header passes the sign-in link as `extra`.
const signIn = <a href="#sign-in">signIn</a>;

// jsdom has no matchMedia: a stub whose width the tests can change.
const media = vi.hoisted(() => ({ matches: false, listeners: new Set<() => void>() }));
window.matchMedia = ((query: string) => ({
  get matches() {
    return media.matches;
  },
  media: query,
  addEventListener: (_: string, listener: () => void) => media.listeners.add(listener),
  removeEventListener: (_: string, listener: () => void) => media.listeners.delete(listener),
})) as unknown as typeof window.matchMedia;

afterEach(() => {
  cleanup();
  media.matches = false;
  media.listeners.clear();
});

const open = () => {
  const button = screen.getByRole("button", { name: "openMenu" });
  fireEvent.click(button);
  return button;
};

describe("MobileMenu", () => {
  it("leaves out links to optional sections that aren't filled", () => {
    render(<MobileMenu filled={["blog"]} />);
    open();
    const dialog = screen.getByRole("dialog", { name: "menuLabel" });
    const hrefs = within(within(dialog).getByRole("navigation"))
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(["/", "/about", "/expertise", "/projects", "/blog", "/contact"]);
  });

  it("opens as a labelled modal dialog with the board's index of sections", () => {
    render(<MobileMenu />);
    const button = open();
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const dialog = screen.getByRole("dialog", { name: "menuLabel" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    const links = within(within(dialog).getByRole("navigation")).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(MENU_NAV.map((item) => item.href));
    // Language and theme sit under the index; no request button (Ahmed's review, 2026-12-14).
    expect(within(dialog).getByRole("button", { name: "theme" })).toBeTruthy();
    expect(within(dialog).queryByRole("button", { name: "consult" })).toBeNull();
  });

  it("puts focus on the close button when it opens", () => {
    render(<MobileMenu />);
    open();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "closeMenu" }));
  });

  it("closes on Escape and gives focus back to its button", () => {
    render(<MobileMenu />);
    open();
    fireEvent.keyDown(document, { key: "Escape" });
    const button = screen.getByRole("button", { name: "openMenu" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button);
  });

  it("stays open for an Esc that something inside already handled", () => {
    render(<MobileMenu />);
    const button = open();
    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    event.preventDefault();
    act(() => {
      document.dispatchEvent(event);
    });
    expect(button.getAttribute("aria-expanded")).toBe("true");
  });

  it("is the menu at every width: it keeps no width listener", () => {
    render(<MobileMenu />);
    const button = open();
    expect(document.body.style.overflow).toBe("hidden");
    expect(media.listeners.size).toBe(0);
    expect(button.textContent).toBe("menuLabel");
  });

  it("closes when sign-in is chosen, even where the header stays mounted", () => {
    render(<MobileMenu extra={signIn} />);
    const button = open();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("link", { name: "signIn" }));
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
  });

  it("closes when the logo is chosen: it goes home, and the header stays mounted", () => {
    render(<MobileMenu />);
    const button = open();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("link", { name: "logo" }));
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
  });

  it("closes from its close button, giving focus back", () => {
    render(<MobileMenu />);
    open();
    fireEvent.click(screen.getByRole("button", { name: "closeMenu" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "openMenu" }));
  });

  it("keeps Tab inside the panel: from the last control to the first, and back", () => {
    render(<MobileMenu extra={signIn} />);
    open();
    const dialog = screen.getByRole("dialog");
    const first = within(dialog).getByRole("link", { name: "logo" });
    const last = within(dialog).getByRole("link", { name: "signIn" });

    last.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(first);

    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
  });
});

describe("trapTab", () => {
  it("leaves other keys alone", () => {
    const panel = document.createElement("div");
    const preventDefault = vi.fn();
    expect(trapTab(panel, { key: "Enter", shiftKey: false, preventDefault })).toBe(false);
    expect(preventDefault).not.toHaveBeenCalled();
  });
});
