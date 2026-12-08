import { getLocale } from "next-intl/server";
import { useTranslations } from "next-intl";
import { connection } from "next/server";
import { Suspense } from "react";
import type { Locale } from "@repo/shared";
import { CONTAINER } from "@/components/public/parts";
import { cx, FOCUS_RING } from "@/components/ui/cx";
import { getFilledSections } from "@/lib/content";
import { AuthLink } from "./auth-link";
import { LanguageSwitch } from "./language-switch";
import { MobileMenu } from "./mobile-menu";
import { CONTACT_NAV, MAIN_NAV, OPTIONAL_SECTIONS, shownLinks, type OptionalSection } from "./nav-items";
import { NavLink } from "./nav-link";
import { SiteLogo } from "./site-logo";
import { ThemeSwitch } from "./theme-switch";

/**
 * Which optional sections have something published, read on request inside
 * Suspense so the header's shell stays static and the build never reads
 * Supabase. Until it arrives (or if it fails), the header links only to the
 * sections that are always there. It reads no session.
 */
async function FilledHeaderBar({ className }: { className?: string }) {
  await connection();
  const filled = await getFilledSections((await getLocale()) as Locale).catch((error: unknown) => {
    console.error("header: filled sections failed", error);
    return [...OPTIONAL_SECTIONS];
  });
  return <HeaderBar className={className} filled={filled} />;
}

/**
 * The public header (the Header board): his name and fields on the start
 * side, four sections, then the language, the theme, sign-in and a quiet
 * contact link on the end side. No request button and no floating contact
 * tab (Ahmed's review, 2026-12-06): the site introduces him first. It stays
 * at the top while the page scrolls, opened by the 2px rule. Below 1280 px it
 * keeps his name, the language, the contact link and the menu; below 768 px
 * the theme and sign-in move into the menu, with «اطلب استشارة».
 */
/** The header stays at the top while the page scrolls. */
export const HEADER_STICKY = "sticky top-0 z-40";

export function SiteHeader() {
  const className = HEADER_STICKY;
  return (
    <Suspense fallback={<HeaderBar className={className} filled={[]} />}>
      <FilledHeaderBar className={className} />
    </Suspense>
  );
}

/**
 * The header's bar. `filled` lists the optional sections to link to (every
 * one by default, as on the design-system page). `signedInAs` draws the
 * signed-in account link there (display only, see AuthLink); the site never
 * passes it.
 */
export function HeaderBar({
  className,
  signedInAs,
  filled = OPTIONAL_SECTIONS,
}: {
  className?: string;
  signedInAs?: string;
  filled?: readonly OptionalSection[];
}) {
  const t = useTranslations("Nav");

  return (
    <header className={cx("border-t-2 border-b border-t-rule border-b-line bg-bg text-ink", className)}>
      <div className={cx(CONTAINER, "relative flex min-h-14 items-stretch justify-between gap-2 sm:gap-6")}>
        {/* The name fits on one line from 375 px and never wraps from 640 px (the line of fields under it may). */}
        <SiteLogo fields className="sm:[&>span>span:first-child]:whitespace-nowrap" />
        <nav aria-label={t("mainLabel")} className="hidden min-[80rem]:flex">
          <ul className="flex">
            {shownLinks(MAIN_NAV, filled).map((item) => (
              <li key={item.href} className="flex">
                <NavLink
                  href={item.href}
                  className={cx(
                    "flex items-center px-3.5 text-[15px] whitespace-nowrap text-ink-2 no-underline transition-state hover:text-ink",
                    "aria-[current=page]:text-ink aria-[current=page]:shadow-[inset_0_-2px_0_var(--accent)]",
                    FOCUS_RING,
                    "focus-visible:-outline-offset-2",
                  )}
                >
                  {t(item.label)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex shrink-0 items-center sm:gap-1">
          {/* The language is one tap away at every width; the theme and sign-in move into the menu on phones. */}
          <LanguageSwitch />
          <div className="hidden items-center gap-1 md:flex">
            <ThemeSwitch />
            <AuthLink signedInAs={signedInAs} />
          </div>
          {/* A quiet link, never a coloured button: contact is always within reach without asking for work. */}
          <NavLink
            href={CONTACT_NAV.href}
            className={cx(
              "inline-flex min-h-11 items-center px-1.5 text-[15px] sm:px-3 whitespace-nowrap text-ink underline decoration-line underline-offset-5 transition-state hover:decoration-ink",
              "aria-[current=page]:decoration-accent",
              FOCUS_RING,
            )}
          >
            {t(CONTACT_NAV.label)}
          </NavLink>
          <MobileMenu
            filled={filled}
            extra={
              <div className="md:hidden">
                <AuthLink className="w-full" signedInAs={signedInAs} />
              </div>
            }
          />
        </div>
      </div>
    </header>
  );
}
