import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import { ArrowForwardIcon } from "@/components/icons";
import { metaSeparator } from "@/components/public/home/format";
import { cx } from "@/components/ui/cx";
import { Link } from "@/i18n/navigation";
import { Breadcrumb, type BreadcrumbItem } from "./breadcrumb";

/**
 * The page column: `container` (1312) of content, centered, with the page
 * margin outside it (16 on phones, 32 from 768, 48 from 1280; the Grid board).
 */
export const CONTAINER = "mx-auto w-full max-w-[calc(var(--container)+2*var(--page-margin))] px-page-margin";

/**
 * A bounded item, until the content tasks turn each list into its own record
 * shape. Square, a hairline edge, on the page ground: no shadow, no raised
 * fill (DESIGN.md "Colour": `surface` is not a card behind every item).
 */
export const CARD = "relative rounded-card border border-line bg-surface p-6";

/** One fact in a page header's ledger, its value already in the page's digits. */
export type PageFact = { label: string; value: string };

/** A fact as the ledger shows it: the value may also be a link, e.g. a service's area. */
export type LedgerFact = { label: string; value: ReactNode };

/**
 * An article's title, set at the reading column: the statement face (the
 * serif in English, Plex in Arabic), so writing reads as writing.
 */
export const PAGE_TITLE = "type-statement text-balance settle";

/**
 * A group's title inside a section (an FAQ category): the display face a
 * step under the section head, so a group is named, not labelled.
 */
export const GROUP_TITLE =
  "display-face text-[clamp(30px,3.2vw,48px)] [&:lang(ar)]:text-[clamp(24px,2.4vw,34px)] [&:lang(ar)]:leading-[1.3]";

/**
 * A detail page's name (an area, a service, a project, a legal page): the
 * display face, big enough to lead the page, a step smaller in Arabic.
 */
export const DETAIL_TITLE =
  "display-face max-w-[16ch] text-[clamp(42px,6.6vw,104px)] [&:lang(ar)]:max-w-none [&:lang(ar)]:text-[clamp(32px,4.6vw,68px)]";

/**
 * The top of every main page (Portrait, 2026-12-16). Never a centred hero.
 *
 * - An index page (no `back`, no `breadcrumb`) sets its section's name
 *   (`eyebrow`) huge in the display face across the page, as a picture:
 *   it is hidden from assistive tech, which reads the page's own sentence,
 *   the `title`, as the h1 under it in the statement face.
 * - A detail page (an area, a service, a project, a course) leads with the
 *   way back or the breadcrumb, `eyebrow` as a small label beside it, and
 *   its `title` (a name) as the h1 in the display face.
 *
 * Under the title: one sentence of his (`intro`) and the actions; at the end
 * side, the page's facts as a ledger, an optional 4:5 photo of him (the About
 * page) with the facts under it, or a short block of the page's own (`aside`).
 * On phones everything stacks.
 */
export function PageHero({
  eyebrow,
  back,
  breadcrumb,
  title,
  intro,
  actions,
  facts,
  photo,
  aside,
}: {
  /** The section's name on an index page; a short label (a course's type) on a detail page. */
  eyebrow?: string;
  back?: { href: string; label: string };
  /** The path to this page, ending with the page itself (the Service and Expertise mockups). */
  breadcrumb?: readonly BreadcrumbItem[];
  title: string;
  /** One sentence of his (SOUL.md principle 1). */
  intro?: ReactNode;
  actions?: ReactNode;
  facts?: readonly LedgerFact[];
  /** A 4:5 photo in the end column. */
  photo?: { src: string; alt: string };
  /** A short block in the end column, after the facts when both are given. Not with `photo`. */
  aside?: ReactNode;
}) {
  const detail = Boolean(back || breadcrumb);
  const shownFacts = facts && facts.length > 0 ? facts : undefined;
  const end = photo ? (
    <>
      <figure className="relative aspect-[4/5] w-full max-w-[420px] overflow-hidden rounded-card bg-surface settle settle-2">
        <Image src={photo.src} alt={photo.alt} fill priority sizes="(min-width: 1024px) 24rem, 420px" className="object-cover" />
      </figure>
      {shownFacts && <Ledger facts={shownFacts} />}
    </>
  ) : (
    <>
      {shownFacts && <Ledger facts={shownFacts} />}
      {aside}
    </>
  );
  const hasEnd = Boolean(photo || shownFacts || aside);

  return (
    <header className={cx(CONTAINER, "pt-8 md:pt-14")}>
      {detail ? (
        <div className="type-small flex flex-wrap items-center gap-x-5 gap-y-2 text-ink-2">
          {breadcrumb && <Breadcrumb items={breadcrumb} />}
          {back && <MoreLink href={back.href} label={back.label} back />}
          {eyebrow && <p className="rounded-control border border-line px-2.5 py-0.5 text-[13px]">{eyebrow}</p>}
        </div>
      ) : (
        eyebrow && (
          // The section's name as a picture: the h1 below carries the page's meaning.
          <p
            aria-hidden="true"
            className="display-face text-[clamp(64px,13vw,200px)] leading-[0.84] select-none settle [&:lang(ar)]:text-[clamp(52px,9.5vw,148px)] [&:lang(ar)]:leading-[1.2]"
          >
            {eyebrow}
          </p>
        )
      )}
      <div
        className={cx(
          "grid gap-x-gutter gap-y-8 pb-12 md:grid-cols-12 md:pb-16",
          detail ? "mt-6 md:mt-8" : eyebrow ? "mt-8 md:mt-12" : undefined,
        )}
      >
        <div className={cx("flex min-w-0 flex-col gap-5", hasEnd ? "md:col-span-7 lg:col-span-8" : "md:col-span-10")}>
          <h1
            className={cx(
              "text-balance settle settle-2",
              detail ? DETAIL_TITLE : "type-statement max-w-[22em]",
            )}
          >
            {title}
          </h1>
          {intro && (
            <div className="type-body max-w-measure text-pretty text-ink-2 settle settle-3 md:text-[19px] [&:lang(ar)]:md:text-[18px]">
              {intro}
            </div>
          )}
          {actions && <div className="mt-1 flex flex-wrap items-center gap-4">{actions}</div>}
        </div>
        {hasEnd && (
          <div className="flex min-w-0 flex-col gap-6 self-end md:col-span-5 lg:col-span-4">{end}</div>
        )}
      </div>
    </header>
  );
}

/** Numbers as evidence: label and value on one line, hairlines between. */
export function Ledger({ facts, className }: { facts: readonly LedgerFact[]; className?: string }) {
  return (
    <dl className={cx("border-t border-line", className)}>
      {facts.map((fact) => (
        <div key={fact.label} className="flex items-baseline justify-between gap-3 border-b border-line py-3">
          <dt className="text-sm text-ink-2">{fact.label}</dt>
          <dd className="font-medium">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * A section's head (the SectionShell board): the rule, the title on the
 * start side, a line of his in the middle, and "see all" with the count on the
 * end side. It stands alone: a section can be hidden or moved without
 * breaking what's around it. On phones the three stack.
 */
export function SectionHead({
  id,
  title,
  intro,
  more,
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  more?: { href: string; label: string; count?: string };
}) {
  return (
    <div className="grid items-end gap-x-gutter gap-y-4 md:grid-cols-12">
      <h2 id={id} className="display-face type-section md:col-span-7">
        {title}
      </h2>
      {/* The intro and the link share the end column, the link under the
          intro, so a long label ("What Ahmed means by …") keeps its width. */}
      {(intro || more) && (
        <div className={cx("grid gap-3 md:col-span-5 md:pb-2", !intro && "md:justify-items-end")}>
          {intro && <p className="type-body max-w-[30em] text-pretty text-ink-2">{intro}</p>}
          {more && (
            <div>
              <MoreLink href={more.href} label={more.label} count={more.count} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** A titled block in a page's body, with the section head of the SectionShell board. */
export function PageSection({
  id,
  title,
  intro,
  more,
  children,
  className,
}: {
  id: string;
  title: string;
  intro?: ReactNode;
  more?: { href: string; label: string; count?: string };
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={className}>
      <SectionHead id={id} title={title} intro={intro} more={more} />
      <div className="mt-8">{children}</div>
    </section>
  );
}

/** Plain text from a long-text field, keeping the editor's line breaks. */
export function TextBlock({ text }: { text: string }) {
  return <p className="max-w-prose whitespace-pre-line text-pretty leading-relaxed">{text}</p>;
}

/**
 * The "more" link (the Link board): it says where it goes and how much is
 * there ("All projects · 38"; an em dash in Arabic, see `metaSeparator`), in the accent with a hairline under it, and an
 * arrow that mirrors with the language. `back` turns the arrow around and
 * puts it first, for links that lead back up, such as "All services".
 */
export function MoreLink({
  href,
  label,
  back = false,
  count,
}: {
  href: string;
  label: string;
  back?: boolean;
  /** How many items wait there, formatted in the page's digits. */
  count?: string;
}) {
  const locale = useLocale();
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 border-b border-current py-1 text-[15px] text-accent transition-state hover:text-ink focus-ring"
    >
      {back && <ArrowForwardIcon aria-hidden="true" className="size-4 rotate-180" />}
      {count ? `${label}${metaSeparator(locale)}${count}` : label}
      {!back && <ArrowForwardIcon aria-hidden="true" className="size-4" />}
    </Link>
  );
}

/**
 * The closing invitation on public pages (the ConsultationCta board): one
 * quiet line and a link to the contact page, never a banner, a photo or a
 * request button (Ahmed's review, 2026-12-06: the pages introduce him, they
 * don't sell). What happens after writing lives on the contact page alone.
 */
export function ConsultationCta() {
  const t = useTranslations("Pages");
  const titleId = useId();

  return (
    <aside aria-labelledby={titleId} className={cx(CONTAINER, "mt-section")}>
      <div className="flex flex-col gap-5 border-t border-rule pt-8 md:flex-row md:items-end md:justify-between md:gap-gutter md:pt-10">
        <div className="flex min-w-0 flex-col gap-3">
          <h2 id={titleId} className="type-statement max-w-[20em] text-balance">
            {t("ctaTitle")}
          </h2>
          <p className="type-body max-w-[34em] text-pretty text-ink-2">{t("ctaText")}</p>
        </div>
        <div className="shrink-0">
          <MoreLink href="/contact" label={t("ctaLink")} />
        </div>
      </div>
    </aside>
  );
}
