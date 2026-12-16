import Image from "next/image";
import { useTranslations } from "next-intl";
import { CONTAINER } from "@/components/public/parts";
import { PhotoMissing } from "@/components/public/listing/parts";
import { StatLedger } from "@/components/public/pages/identity";
import { ButtonLink } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { HomeSection, HomeStat } from "@/lib/content";

type HeroContent = Extract<HomeSection, { key: "hero" }>["content"];

/**
 * §6.2 #1 (Portrait, 2026-12-14): his name as the page's h1, set huge in the
 * display face, the first word in ink behind the 4:5 portrait and the last in
 * the accent over it. His statement sits on the start side, his title and the
 * one action (to learn about him) on the end side. No request button
 * (Ahmed's review, 2026-12-06). The quick stats, when passed, follow as the
 * quiet ledger.
 *
 * On phones it reads down: the name around the photo, then the statement,
 * the title and the button.
 */
export function HeroSection({
  content,
  stats = [],
  sample,
}: {
  content: HeroContent;
  stats?: readonly HomeStat[];
  /** The design-system page: its own id, and the name as a paragraph, not a second h1. */
  sample?: string;
}) {
  const t = useTranslations("Home");
  const tWork = useTranslations("ContentWork");
  const titleId = sample ? `${sample}-title` : "home-hero-title";
  const Title = sample ? "p" : "h1";
  const photo = content.photoUrl;
  const [first, ...rest] = content.name.split(" ");
  const last = rest.join(" ");

  return (
    <section
      aria-labelledby={titleId}
      data-section={sample ? undefined : "hero"}
      className={cx("relative overflow-x-clip", !sample && "pt-2 lg:pt-4")}
    >
      {/*
        One measure drives the layout: --mega (the name's size), --lh (its line
        height), --pw (the photo's width), --pt (the photo's top). The photo
        sits under the first word, and the last word lands over its lower edge.
      */}
      <div
        className={cx(
          CONTAINER,
          "relative [--lh:0.8] [--mega:clamp(58px,16vw,232px)] [--pt:calc(var(--mega)*var(--lh)*var(--ptf))] [--ptf:1] [--pw:min(74vw,340px)]",
          // On a wide screen the portrait overlaps the first word; on a phone it sits under it, so the word stays whole.
          "lg:[--ptf:0.74] lg:[--pw:clamp(280px,29vw,430px)]",
          "[&:lang(ar)]:[--lh:1.05] [&:lang(ar)]:[--mega:clamp(72px,13vw,196px)] [&:lang(ar)]:[--ptf:1.05]",
        )}
      >
        <Title id={titleId} className="display-face text-center text-[length:var(--mega)] leading-(--lh)">
          <span className="relative z-0 block settle">{first}</span>{" "}
          {last && (
            <span className="relative z-20 mt-[calc(var(--pt)+var(--pw)*1.25-var(--mega)*var(--lh)*1.6)] block text-accent settle settle-2">
              {last}
            </span>
          )}
        </Title>

        <figure className="absolute start-1/2 top-(--pt) z-10 aspect-[4/5] w-(--pw) -translate-x-1/2 overflow-hidden rounded-card bg-surface settle settle-2 rtl:translate-x-1/2">
          {photo ? (
            <Image
              src={photo}
              alt={t("photoAlt", { name: content.name })}
              fill
              priority={!sample}
              sizes="(min-width: 1024px) 30vw, 340px"
              className="object-cover"
            />
          ) : (
            // Not uploaded yet: the hatched panel, never a broken image (DESIGN.md "Imagery").
            <PhotoMissing label={tWork("gallery.missing")} className="absolute inset-0" />
          )}
        </figure>

        <div className="mt-8 grid gap-6 pb-4 lg:pointer-events-none lg:absolute lg:inset-x-page-margin lg:top-[calc(var(--pt)+var(--pw)*0.3)] lg:mt-0 lg:grid-cols-[minmax(0,1fr)_var(--pw)_minmax(0,1fr)] lg:gap-gutter">
          <p className="type-statement max-w-[13em] settle settle-3 lg:pointer-events-auto lg:pe-4 lg:text-[clamp(26px,2.3vw,36px)] lg:[&:lang(ar)]:text-[clamp(20px,1.7vw,26px)]">
            {content.valueStatement}
          </p>
          <div className="hidden lg:block" />
          <div className="flex flex-col items-start gap-4 settle settle-3 lg:pointer-events-auto lg:items-end lg:text-end">
            <p className="type-small max-w-[18em] text-ink-2">{content.title}</p>
            <ButtonLink href="/about" size="lg">
              {t("aboutCta")}
            </ButtonLink>
          </div>
        </div>
      </div>
      {stats.length > 0 && (
        <div className={cx(CONTAINER, "mt-12")}>
          <StatLedger stats={stats} />
        </div>
      )}
    </section>
  );
}
