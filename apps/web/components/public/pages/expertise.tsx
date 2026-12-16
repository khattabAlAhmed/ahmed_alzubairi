import { useLocale, useTranslations } from "next-intl";
import { ArrowForwardIcon } from "@/components/icons";
import { EmptyState } from "@/components/empty-state";
import { formatNumber } from "@/components/public/home/format";
import { AREA_PARAM } from "@/components/public/projects/filters";
import { cx, INLINE_LINK } from "@/components/ui/cx";
import { Link } from "@/i18n/navigation";
import type { ExpertiseArea, ExpertiseAreaDetail, Project, Service } from "@/lib/content";
import { RichText } from "../rich-text";
import { Figure } from "../listing/parts";
import { CONTAINER, ConsultationCta, MoreLink, PageHero, PageSection } from "../parts";
import { ProjectStoryList, ProjectStoryRow, storyFromProject } from "../project-story";
import { OrganizationRegister, ServiceRows } from "./identity";
import { servedOrganizations } from "./related";

/** The project that stands for an area: its featured one, else its newest. */
export function witnessProject(projects: readonly Project[], areaId: string): Project | null {
  const inArea = projects.filter((project) => project.expertiseId === areaId);
  return inArea.find((project) => project.isFeatured) ?? inArea[0] ?? null;
}

/**
 * `/expertise`, «مجالات عمله» (Ahmed's review, 2026-12-06: expertise and
 * services on one page, no counters): his question opens the page; then each
 * area published in this language, with what it means, the work he does in
 * it (each linking to its page) and one project that stands for it; then any
 * work outside the areas, and the fields his work is growing into.
 */
export function ExpertiseListPage({
  areas,
  services,
  projects,
}: {
  areas: ExpertiseArea[];
  /** Published services, listed under their area. */
  services: Service[];
  /** Published projects, newest first, for each area's witness. */
  projects: Project[];
}) {
  const t = useTranslations("Pages");
  const tNav = useTranslations("Nav");
  const areaIds = new Set(areas.map((area) => area.id));
  const other = services.filter((service) => !service.expertiseId || !areaIds.has(service.expertiseId));
  const empty = areas.length === 0 && services.length === 0;

  return (
    <>
      <PageHero eyebrow={tNav("services")} title={t("expertiseSentence")} intro={<p>{t("expertiseIntro")}</p>} />
      <div className={cx(CONTAINER, "grid gap-section")}>
        {empty ? (
          <EmptyState
            variant="page"
            level={2}
            title={t("emptyExpertiseTitle")}
            text={t("emptyExpertise")}
            action={<MoreLink href="/contact" label={tNav("contact")} />}
          />
        ) : (
          <>
            {areas.map((area) => {
              const work = services.filter((service) => service.expertiseId === area.id);
              const witness = witnessProject(projects, area.id);
              return (
                <PageSection
                  key={area.id}
                  id={`area-${area.slug}`}
                  title={area.title}
                  intro={area.summary}
                  more={{ href: `/expertise/${area.slug}`, label: t("areaMeaning", { area: area.title }) }}
                >
                  {work.length > 0 && <ServiceRows services={work} headingLevel={3} />}
                  {witness && (
                    <p className="type-small mt-4 flex flex-wrap items-baseline gap-x-2 text-ink-2">
                      <span>{t("areaWitness")}:</span>
                      <Link href={`/projects/${witness.slug}`} className={cx(INLINE_LINK, "text-ink")}>
                        {witness.title}
                      </Link>
                    </p>
                  )}
                </PageSection>
              );
            })}
            {other.length > 0 && (
              <PageSection id="other-work" title={t("otherWork")}>
                <ServiceRows services={other} headingLevel={3} />
              </PageSection>
            )}
          </>
        )}
        <PageSection id="expanding" title={t("expandingTitle")}>
          <p className="type-body max-w-measure text-pretty">{t("expandingText")}</p>
        </PageSection>
      </div>
      <ConsultationCta />
    </>
  );
}

/** How many projects an area page shows before "all projects in this area". */
export const AREA_PROJECTS_SHOWN = 3;

/**
 * `/expertise/[slug]` (the Expertise mockup): the page header with the area's
 * counts as a ledger; what he means by the area, with its services beside it;
 * its latest projects as stories; and the organizations served. Organizations
 * come from the projects, so a hidden name is already its general label
 * (§6.6). Sections with nothing to show aren't rendered.
 */
export function ExpertiseDetailPage({
  area,
  services,
  projects,
}: {
  area: ExpertiseAreaDetail;
  /** Published services in this area. */
  services: Service[];
  /** Published projects in this area, newest first. */
  projects: Project[];
}) {
  const t = useTranslations("Pages");
  const tNav = useTranslations("Nav");
  const locale = useLocale() === "ar" ? "ar" : "en";
  const n = (value: number) => formatNumber(value, locale);

  const organizations = servedOrganizations(projects);
  // Newest first, as `getProjects` gives them.
  const shown = projects.slice(0, AREA_PROJECTS_SHOWN);
  const facts = [
    projects.length > 0 && { label: t("factProjects"), value: n(projects.length) },
    organizations.length > 0 && { label: t("factOrganizations"), value: n(organizations.length) },
  ].filter((fact) => fact !== false);
  const projectsHref = `/projects?${AREA_PARAM}=${encodeURIComponent(area.slug)}`;

  return (
    <>
      <PageHero
        breadcrumb={[{ label: tNav("expertise"), href: "/expertise" }, { label: area.title }]}
        title={area.title}
        intro={<p>{area.summary}</p>}
        facts={facts}
      />
      {area.image && (
        // The wide photo under the header (the Expertise mockup). It sits in the first screen at every width and is often the LCP, so it loads at once.
        <div className={CONTAINER}>
          <Figure
            image={{ src: area.image.url, alt: area.image.alt }}
            crop="band"
            caption={area.image.caption ?? undefined}
            // The page column: 100vw less the page margins (16/32/48 px), at most 1312 px.
            sizes="(min-width: 1408px) 1312px, (min-width: 1280px) calc(100vw - 96px), (min-width: 768px) calc(100vw - 64px), calc(100vw - 32px)"
            priority
          />
        </div>
      )}
      <div className={cx(CONTAINER, "mt-section grid gap-section")}>
        {(area.body || services.length > 0) && (
          <section aria-labelledby="area-meaning" className="grid gap-x-gutter gap-y-6 md:grid-cols-12">
            <h2 id="area-meaning" className="type-statement max-w-[22em] text-balance md:col-span-12">
              {t("areaMeaning", { area: area.title })}
            </h2>
            {area.body && <RichText doc={area.body} className="max-w-measure md:col-span-9 lg:col-span-7" />}
            {services.length > 0 && (
              <nav
                aria-labelledby="area-services"
                className="self-start border-t border-rule md:col-span-9 lg:col-span-4 lg:col-start-9"
              >
                <p id="area-services" className="type-caption py-2.5 text-ink-2">
                  {t("areaServices")}
                </p>
                <ul>
                  {services.map((service) => (
                    <li key={service.id} className="border-t border-line last:border-b">
                      <Link
                        href={`/services/${service.slug}`}
                        className="group flex items-center justify-between gap-3 py-3 text-ink no-underline transition-state hover:text-accent focus-ring"
                      >
                        <span className="type-small decoration-1 underline-offset-4 group-hover:underline">{service.title}</span>
                        <ArrowForwardIcon aria-hidden="true" className="size-4 shrink-0 text-ink-2" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </section>
        )}
        {shown.length > 0 && (
          <PageSection
            id="area-projects"
            title={t("areaProjects")}
            intro={
              projects.length > shown.length
                ? t("areaProjectsCount", { count: projects.length, shown: n(projects.length) })
                : undefined
            }
            more={{ href: projectsHref, label: t("areaAllProjects") }}
          >
            <ProjectStoryList>
              {shown.map((project) => (
                <ProjectStoryRow key={project.id} story={storyFromProject(project)} headingLevel={3} />
              ))}
            </ProjectStoryList>
          </PageSection>
        )}
        {organizations.length > 0 && (
          <PageSection
            id="area-organizations"
            title={t("areaOrganizations")}
            more={{ href: "/clients", label: t("allOrganizations") }}
          >
            <OrganizationRegister partners={organizations.map((name) => ({ id: name, name, logoUrl: null }))} />
          </PageSection>
        )}
      </div>
    </>
  );
}
