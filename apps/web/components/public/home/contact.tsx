import type { Locale } from "@repo/shared";
import { useTranslations } from "next-intl";
import { CONTAINER, MoreLink } from "@/components/public/parts";
import { cx } from "@/components/ui/cx";
import type { PublicSiteSettings } from "@/lib/content";
import { sectionHeadingId } from "./section";

/**
 * §6.2, the page's close (the ConsultationCta board): the heading and intro
 * set in the dashboard, a quiet link to the contact page and his email as
 * data. One line, no photo, no steps and no request button (Ahmed's review,
 * 2026-12-06): the steps live on the contact page. The address reads LTR.
 */
export function ContactSection({
  heading,
  intro,
  settings,
}: {
  heading: string;
  intro?: string;
  settings: Pick<PublicSiteSettings, "contactEmail" | "whatsappNumber">;
  /** Kept for the callers; the close has no numbers to format. */
  locale?: Locale;
}) {
  const t = useTranslations("Home");
  const tPages = useTranslations("Pages");
  const headingId = sectionHeadingId("contact");

  return (
    <aside aria-labelledby={headingId} data-section="contact" className={cx(CONTAINER, "mt-section")}>
      <div className="flex flex-col gap-4 border-t border-rule pt-7 md:flex-row md:items-end md:justify-between md:gap-gutter">
        <div className="flex min-w-0 flex-col gap-2">
          <h2 id={headingId} className="type-statement max-w-[20em] text-balance">
            {heading}
          </h2>
          {intro && <p className="max-w-[34em] text-pretty text-ink-2 type-body">{intro}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2">
          <MoreLink href="/contact" label={tPages("ctaLink")} />
          {settings.contactEmail && (
            <a
              href={`mailto:${settings.contactEmail}`}
              dir="ltr"
              className="font-mono text-[13px] break-all text-ink-2 underline-offset-4 transition-state hover:text-ink hover:underline focus-ring"
            >
              <span className="sr-only">{t("email")}: </span>
              {settings.contactEmail}
            </a>
          )}
        </div>
      </div>
    </aside>
  );
}
