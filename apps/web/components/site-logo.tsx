import { siteName, type Locale } from "@repo/shared";
import { useLocale, useTranslations } from "next-intl";
import { cx, FOCUS_RING } from "@/components/ui/cx";
import { Link } from "@/i18n/navigation";

/**
 * The hat mark (docs/design/brand): crown and brim in ink, the band in the
 * accent, so it follows the theme. Decorative: the name beside it is the label.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="2 10 44 26" aria-hidden="true" focusable="false" className={cx("shrink-0", className)}>
      <path
        d="M11.5 29.5 L14.8 14.2 C15.2 12.4 16.6 11.6 18.4 12.1 C20.6 12.7 21.8 15.2 24 15.2 C26.2 15.2 27.4 12.7 29.6 12.1 C31.4 11.6 32.8 12.4 33.2 14.2 L36.5 29.5 Z"
        fill="currentColor"
      />
      <rect x="12.3" y="24" width="23.4" height="3.8" className="fill-accent" />
      <path
        d="M2.5 33.5 Q24 27.2 45.5 33.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * The logo: the hat mark and his name as a link home, and on wide screens the
 * line of his fields under the name (the Header board).
 */
export function SiteLogo({ fields = false, className }: { fields?: boolean; className?: string }) {
  const t = useTranslations("Header");
  const locale = useLocale() as Locale;

  return (
    <Link
      href="/"
      className={cx("flex min-w-0 items-center gap-2 py-3.5 sm:gap-2.5 text-ink no-underline", FOCUS_RING, className)}
    >
      <LogoMark className="h-[20px] w-[34px] sm:h-[22px] sm:w-[37px] md:h-[26px] md:w-[44px]" />
      <span className="flex min-w-0 flex-col justify-center">
        <span className="text-[15px] leading-[1.4] font-semibold sm:text-[17px] md:text-[19px]">{siteName(locale)}</span>
        {fields && <span className="hidden text-xs leading-[1.4] text-ink-2 lg:block">{t("fields")}</span>}
      </span>
    </Link>
  );
}
