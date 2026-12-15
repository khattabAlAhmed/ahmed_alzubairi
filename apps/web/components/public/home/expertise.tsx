import { useTranslations } from "next-intl";
import { MoreLink } from "@/components/public/parts";
import { CONTAINER } from "@/components/public/parts";
import { ArrowForwardIcon } from "@/components/icons";
import { cx, FOCUS_RING, ON_INK_SCOPE } from "@/components/ui/cx";
import { Link } from "@/i18n/navigation";
import type { ExpertiseArea } from "@/lib/content";
import { sectionHeadingId } from "./section";

/** §6.2 #3: the three areas. */
export const HOME_EXPERTISE_COUNT = 3;

/**
 * §6.2 #3 (Portrait, 2026-12-14): a dark ink band, the three areas as large
 * rows in the display face, each a link to its page. A row turns cobalt
 * under the pointer or focus and shows its summary.
 */
export function ExpertiseSection({
  heading,
  intro,
  areas,
}: {
  heading: string;
  intro?: string;
  areas: ExpertiseArea[];
}) {
  const t = useTranslations("Home");
  const headingId = sectionHeadingId("expertise");

  return (
    <section
      aria-labelledby={headingId}
      data-section="expertise"
      // The band keeps the page's cobalt for the hover before ink and accent are re-colored inside.
      className="mt-section bg-ink text-bg [--band-cobalt:var(--accent)] [--band-on-cobalt:var(--on-accent)]"
    >
      <div className={cx(CONTAINER, ON_INK_SCOPE, "[--accent:var(--bg)] py-20 md:py-28")}>
        <div className="grid items-end gap-x-gutter gap-y-4 md:grid-cols-12">
          <h2 id={headingId} className="display-face type-section md:col-span-7">
            {heading}
          </h2>
          {intro && <p className="type-body max-w-[30em] text-pretty text-ink-2 md:col-span-3 md:pb-2">{intro}</p>}
          <div className={cx("md:justify-self-end md:pb-2", intro ? "md:col-span-2" : "md:col-span-5")}>
            <MoreLink href="/expertise" label={t("allExpertise")} />
          </div>
        </div>
        <ol className="mt-12 border-t border-line md:mt-16">
          {areas.slice(0, HOME_EXPERTISE_COUNT).map((area, index) => (
            <li key={area.id} className="border-b border-line">
              <Link
                href={`/expertise/${area.slug}`}
                className={cx(
                  "group grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-card px-3 py-6 text-ink no-underline md:grid-cols-[4rem_minmax(0,1fr)_minmax(0,20rem)_auto] md:gap-x-gutter md:px-5 md:py-8",
                  "transition-state hover:bg-(--band-cobalt) hover:text-(--band-on-cobalt) focus-visible:bg-(--band-cobalt) focus-visible:text-(--band-on-cobalt)",
                  FOCUS_RING,
                )}
              >
                <span aria-hidden="true" className="col-start-1 row-start-1 font-mono text-[13px] opacity-70">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="col-start-2 row-start-1 display-face text-[clamp(34px,5.4vw,84px)] [&:lang(ar)]:text-[clamp(28px,3.8vw,54px)]">
                  {area.title}
                </h3>
                <p className="col-start-2 row-start-2 type-small text-pretty opacity-80 md:col-start-3 md:row-start-1">
                  {area.summary}
                </p>
                <ArrowForwardIcon
                  size={24}
                  className="col-start-3 row-start-1 transition-transform duration-200 group-hover:translate-x-1 md:col-start-4 rtl:group-hover:-translate-x-1"
                />
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
