import { siteName, type Locale } from "@repo/shared";
import { useLocale, useTranslations } from "next-intl";
import { cx, FOCUS_RING } from "@/components/ui/cx";
import { Link } from "@/i18n/navigation";
import { LOGO_PATH, LOGO_TRANSFORM, LOGO_VIEW_BOX } from "./logo-mark-path";

/**
 * The A monogram (docs/design/brand/logo-a.svg) in `currentColor`, so it
 * follows the text it sits beside. Decorative: the name beside it is the label.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox={LOGO_VIEW_BOX} aria-hidden="true" focusable="false" className={cx("shrink-0 overflow-visible", className)}>
      <path transform={LOGO_TRANSFORM} d={LOGO_PATH} fill="currentColor" />
    </svg>
  );
}

/**
 * The logo (Portrait): the A monogram and his name in the display face, on
 * two lines, as a link home. `fields` adds the line of his fields under the
 * name on wide screens.
 */
export function SiteLogo({ fields = false, className }: { fields?: boolean; className?: string }) {
  const t = useTranslations("Header");
  const locale = useLocale() as Locale;
  const [first, ...rest] = siteName(locale).split(" ");

  return (
    <Link
      href="/"
      data-testid="logo"
      className={cx("flex min-w-0 items-center gap-2.5 py-3 text-current no-underline sm:gap-3", FOCUS_RING, className)}
    >
      <LogoMark className="h-[34px] w-[40px] sm:h-[40px] sm:w-[47px]" />
      <span className="flex min-w-0 flex-col justify-center">
        <span className="display-face text-[19px] leading-[0.95] sm:text-[22px] [&:lang(ar)]:text-[17px] [&:lang(ar)]:leading-[1.35] sm:[&:lang(ar)]:text-[19px]">
          {first}
          <br />
          {rest.join(" ")}
        </span>
        {fields && <span className="mt-1 hidden text-xs leading-[1.4] text-ink-2 xl:block">{t("fields")}</span>}
      </span>
    </Link>
  );
}
