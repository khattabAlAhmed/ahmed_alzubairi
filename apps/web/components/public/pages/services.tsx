import type { Locale } from "@repo/shared";
import { useLocale, useTranslations } from "next-intl";
import { FaqItem } from "@/app/[locale]/(public)/faq/faq-list";
import { formatNumber } from "@/components/public/home/format";
import { cx, INLINE_LINK } from "@/components/ui/cx";
import { Link } from "@/i18n/navigation";
import type { ExpertiseArea, Faq, Project, ServiceDetail } from "@/lib/content";
import { CONTAINER, PageHero, PageSection, type LedgerFact } from "../parts";
import { ProjectStoryList, ProjectStoryRow, storyFromProject } from "../project-story";
import { RequestPanel, ServiceFacts, splitLines, StageStrip } from "./identity";
import { buttonClasses } from "@/components/ui/button";
import { CONTACT_SERVICE_PARAM } from "@/components/public/contact/params";

/**
 * `/services/[slug]` (the Service mockup): the page header with the service's
 * facts as a ledger; who it suits and what the client receives; the work
 * stages; projects from this service as stories; its questions. A quiet
 * «تواصل بشأن هذا العمل» (to the contact form, no account needed) sits in the
 * panel beside the facts. Each part after the facts opens with a section head
 * in the display face (Portrait), at the page's full width, so the project
 * rows keep their columns. Parts with nothing to show aren't rendered.
 */
export function ServiceDetailPage({
  service,
  area,
  projects,
  faqs,
}: {
  service: ServiceDetail;
  /** The service's expertise area, when it's published in this language. */
  area: ExpertiseArea | null;
  /** Projects linked to this service. */
  projects: Project[];
  /** FAQs attached to this service. */
  faqs: Faq[];
}) {
  const t = useTranslations("Pages");
  const tNav = useTranslations("Nav");
  const tIdentity = useTranslations("ContentIdentity.service");

  // No counters (Ahmed's review, 2026-12-06): only the area, linked.
  const facts: LedgerFact[] = [
    // The area links to its page, as everywhere else on the site.
    ...(area
      ? [
          {
            label: t("area"),
            value: (
              <Link href={`/expertise/${area.slug}`} className={INLINE_LINK}>
                {area.title}
              </Link>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHero
        breadcrumb={[{ label: tNav("services"), href: "/expertise" }, { label: service.title }]}
        title={service.title}
        intro={<p>{service.summary}</p>}
        facts={facts}
      />
      <div className={cx(CONTAINER, "mt-4 grid gap-section md:mt-12")}>
        <div className="grid gap-x-gutter gap-y-10 lg:grid-cols-12">
          {(service.audience || service.deliverables) && (
            <div className="min-w-0 lg:col-span-8">
              <ServiceFacts audience={service.audience} deliverables={service.deliverables} />
            </div>
          )}
          <aside className="lg:col-span-4 lg:col-start-9">
            <RequestPanel
              title={service.title}
              action={
                <Link
                  href={{ pathname: "/contact", query: { [CONTACT_SERVICE_PARAM]: service.slug } }}
                  className={buttonClasses({ variant: "secondary", className: "flex w-full no-underline" })}
                >
                  {t("requestService")}
                </Link>
              }
            >
              <p className="type-small text-pretty text-ink-2">{tIdentity("panelNote")}</p>
            </RequestPanel>
          </aside>
        </div>
        {service.stages && (
          <PageSection id="service-stages" title={t("stages")}>
            <Stages text={service.stages} />
          </PageSection>
        )}
        {projects.length > 0 && (
          <PageSection id="service-projects" title={t("serviceProjects")}>
            <ProjectStoryList>
              {projects.map((project) => (
                <ProjectStoryRow
                  key={project.id}
                  story={storyFromProject(project, { area: area?.title })}
                  headingLevel={3}
                />
              ))}
            </ProjectStoryList>
          </PageSection>
        )}
        {faqs.length > 0 && (
          <PageSection id="service-faqs" title={t("serviceFaqs")}>
            <div className="border-t border-rule">
              {faqs.map((faq, index) => (
                <FaqItem key={faq.id} question={faq.question} answer={faq.answer} open={index === 0} />
              ))}
            </div>
          </PageSection>
        )}
      </div>
    </>
  );
}

/**
 * Work stages as numbered columns (the ServicePage board) when the editor
 * wrote one stage per line, otherwise as text. Numbers in the page's digits.
 */
export function Stages({ text }: { text: string }) {
  const locale = useLocale() as Locale;
  return <StageStrip text={text} formatIndex={(n) => formatNumber(n, locale)} />;
}

/** One stage per non-blank line, without list markers the editor may have typed. */
export function splitStages(text: string): string[] {
  return splitLines(text);
}
