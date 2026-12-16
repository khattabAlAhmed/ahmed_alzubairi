"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { cx, FOCUS_RING, ON_ACCENT_SCOPE } from "./ui/cx";
import { CONTAINER } from "./public/parts";
import { buttonClasses } from "./ui/button";
import { ArrowForwardIcon } from "./icons";
import { SiteLogo } from "./site-logo";
import { LanguageSwitch } from "./language-switch";
import { MENU_NAV, OPTIONAL_SECTIONS, shownLinks, type OptionalSection } from "./nav-items";
import { NavLink } from "./nav-link";
import { ThemeSwitch } from "./theme-switch";

/** What Tab can reach inside the panel, in order. */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keeps Tab and Shift+Tab inside `panel`: from the last control to the first,
 * and back. Returns true when it moved focus.
 */
export function trapTab(panel: HTMLElement, event: Pick<KeyboardEvent, "key" | "shiftKey" | "preventDefault">) {
  if (event.key !== "Tab") return false;
  const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((item) => !item.closest("[hidden]"));
  const first = items[0];
  const last = items.at(-1);
  if (!first || !last) return false;
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !panel.contains(active))) {
    event.preventDefault();
    last.focus();
    return true;
  }
  if (!event.shiftKey && (active === last || !panel.contains(active))) {
    event.preventDefault();
    first.focus();
    return true;
  }
  return false;
}

/**
 * The menu (Portrait, 2026-12-14): the Menu button in the header opens it at
 * every width, as a full-screen cobalt panel and a labelled modal dialog. The
 * logo and Close on top, then the sections in the display face with the
 * current page marked, then the language, the theme and sign-in. Focus stays
 * inside until it closes; Esc closes it and gives focus back to the button.
 * `extra` holds the sign-in link.
 */
export function MobileMenu({
  extra,
  filled = OPTIONAL_SECTIONS,
}: {
  extra?: ReactNode;
  /** The optional sections to link to (see `shownLinks`). */
  filled?: readonly OptionalSection[];
}) {
  const t = useTranslations("Header");
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  const shut = (giveFocusBack: boolean) => {
    setOpen(false);
    // Back to the button that opened it, never lost on the page (WCAG 2.4.3).
    if (giveFocusBack) toggle.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    // The page under the menu doesn't scroll while it is open.
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Something inside (the untranslated note) already used this Esc.
        if (event.defaultPrevented) return;
        setOpen(false);
        toggle.current?.focus();
        return;
      }
      if (panel.current) trapTab(panel.current, event);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  return (
    <div>
      <button
        ref={toggle}
        type="button"
        className={buttonClasses({ size: "sm", className: "min-h-11 px-5 sm:min-h-12 sm:px-6" })}
        aria-label={t("openMenu")}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(true)}
      >
        {t("menuLabel")}
      </button>
      <div hidden={!open} className="fixed inset-0 z-50">
        <div
          ref={panel}
          id={panelId}
          role="dialog"
          aria-modal="true"
          aria-label={t("menuLabel")}
          className={cx(ON_ACCENT_SCOPE, "absolute inset-0 flex flex-col overflow-y-auto overscroll-contain menu-in")}
        >
          <MenuPanel closeRef={close} onClose={shut} extra={extra} filled={filled} />
        </div>
      </div>
    </div>
  );
}

/**
 * What the menu holds, from the logo and Close down to sign-in. The
 * design-system page shows it in place, open.
 */
export function MenuPanel({
  closeRef,
  onClose,
  extra,
  filled = OPTIONAL_SECTIONS,
}: {
  closeRef?: RefObject<HTMLButtonElement | null>;
  onClose: (giveFocusBack: boolean) => void;
  extra?: ReactNode;
  filled?: readonly OptionalSection[];
}) {
  const t = useTranslations("Header");
  const tNav = useTranslations("Nav");
  return (
    <div className={cx(CONTAINER, "flex min-h-full flex-1 flex-col")}>
      <div className="flex min-h-[76px] shrink-0 items-center justify-between gap-3 sm:min-h-[88px]">
        {/* The logo goes home: close the menu like the links below. */}
        <div onClickCapture={() => onClose(false)}>
          <SiteLogo />
        </div>
        <button
          ref={closeRef}
          type="button"
          className={cx(
            "inline-flex min-h-11 cursor-pointer items-center rounded-control border border-current px-5 text-sm font-semibold text-ink transition-state hover:bg-surface-hover sm:min-h-12",
            FOCUS_RING,
          )}
          aria-label={t("closeMenu")}
          onClick={() => onClose(true)}
        >
          {t("closeShort")}
        </button>
      </div>
      <nav aria-label={tNav("mainLabel")} className="mt-4 flex-1 sm:mt-8">
        <ol className="border-t border-line">
          {shownLinks(MENU_NAV, filled).map((item) => (
            <li key={item.href} className="border-b border-line">
              <NavLink
                href={item.href}
                onClick={() => onClose(false)}
                className={cx(
                  "group flex items-center justify-between gap-4 py-2.5 text-ink no-underline sm:py-3",
                  "display-face text-[clamp(34px,6.4vw,72px)] [&:lang(ar)]:text-[clamp(28px,4.4vw,52px)]",
                  "transition-state hover:text-ink-2",
                  "aria-[current=page]:text-ink-2",
                  FOCUS_RING,
                  "focus-visible:-outline-offset-2",
                )}
              >
                <span>{tNav(item.label)}</span>
                <ArrowForwardIcon
                  size={24}
                  className="shrink-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                />
              </NavLink>
            </li>
          ))}
        </ol>
      </nav>
      <div className="mt-8 mb-6 flex shrink-0 flex-wrap items-center gap-2 sm:gap-4 [&>*]:min-h-12">
        <LanguageSwitch long />
        <ThemeSwitch withText />
        {extra && (
          <div className="ms-auto" onClickCapture={() => onClose(false)}>
            {extra}
          </div>
        )}
      </div>
    </div>
  );
}
