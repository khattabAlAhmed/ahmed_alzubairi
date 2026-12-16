import { getLocale } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";
import type { Locale } from "@repo/shared";
import { CONTAINER } from "@/components/public/parts";
import { cx } from "@/components/ui/cx";
import { getFilledSections } from "@/lib/content";
import { AuthLink } from "./auth-link";
import { LanguageSwitch } from "./language-switch";
import { MobileMenu } from "./mobile-menu";
import { OPTIONAL_SECTIONS, type OptionalSection } from "./nav-items";
import { SiteLogo } from "./site-logo";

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
 * The public header (Portrait, 2026-12-14): the A monogram and his name on
 * the start side; the other language and the Menu button on the end side, at
 * every width. Everything else (the sections, contact, the theme and sign-in)
 * is in the menu: no sign-in and no request button in the bar (Ahmed's
 * review, 2026-12-14). It stays at the top while the page scrolls, over a
 * soft wash of the page color.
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
 * The header's bar. `filled` lists the optional sections the menu links to
 * (every one by default, as on the design-system page). `signedInAs` draws the
 * signed-in account link in the menu (display only, see AuthLink); the site
 * never passes it.
 */
export function HeaderBar({
  // Positioned either way: sticky on the site, relative on the design-system page.
  className = "relative",
  signedInAs,
  filled = OPTIONAL_SECTIONS,
}: {
  className?: string;
  signedInAs?: string;
  filled?: readonly OptionalSection[];
}) {
  return (
    <header className={cx("text-ink", className)}>
      {/*
       * The frosted glass is its own layer, beside the bar's content and not
       * on the header: a backdrop-filter on an ancestor would trap the menu's
       * full-screen panel inside the header's box.
       */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] backdrop-blur-md"
      />
      <div className={cx(CONTAINER, "relative flex min-h-[76px] items-center justify-between gap-3 sm:min-h-[88px]")}>
        <SiteLogo fields />
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          {/* The language is one tap away at every width. */}
          <LanguageSwitch />
          <MobileMenu filled={filled} extra={<AuthLink className="w-full justify-center" signedInAs={signedInAs} />} />
        </div>
      </div>
    </header>
  );
}
