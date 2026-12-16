import { useTranslations } from "next-intl";
import type { Project } from "@/lib/content";
import Image from "next/image";
import { cx } from "@/components/ui/cx";
import { Link } from "@/i18n/navigation";
import { LogoMark } from "@/components/site-logo";
import { HomeSectionShell } from "./section";

/** §6.2 #6: three projects. */
export const HOME_PROJECT_COUNT = 3;

/**
 * Featured projects first, in their order, then the rest, up to three, so the
 * section stays full while fewer than three are featured.
 */
export function selectHomeProjects(projects: Project[], count = HOME_PROJECT_COUNT): Project[] {
  const featured = projects.filter((project) => project.isFeatured);
  const others = projects.filter((project) => !project.isFeatured);
  return [...featured, ...others].slice(0, count);
}

/**
 * Portrait (2026-12-14): up to three project cards, each a photo with a dark
 * wash, the organization, the title in the display face and what changed,
 * linking to the project. Without a cover the card is a plain surface.
 * `organization` is already the general label when the name is hidden: the
 * real name never reaches this component (lib/content, §6.6).
 */
export function ProjectsSection({
  heading,
  intro,
  projects,
}: {
  heading: string;
  intro?: string;
  projects: Project[];
}) {
  const t = useTranslations("Home");
  const tRecord = useTranslations("ContentWork.record");
  const shown = selectHomeProjects(projects);

  return (
    <HomeSectionShell
      sectionKey="projects"
      heading={heading}
      intro={intro}
      action={{ href: "/projects", label: t("allProjects") }}
    >
      <ul className="grid gap-gutter md:grid-cols-3">
        {shown.map((project) => {
          const cover = project.coverUrl;
          return (
            <li key={project.id} className="flex">
              <article
                className={cx(
                  "group relative isolate flex w-full flex-col justify-end overflow-hidden rounded-card",
                  cover ? "min-h-[440px] text-white md:min-h-[520px]" : "min-h-[300px] bg-accent-wash text-ink md:min-h-[520px]",
                )}
              >
                {/*
                  The picture sits behind the text in its own layer, so the title link's
                  stretched area reaches the whole card, not only the text box.
                */}
                <div aria-hidden="true" className="absolute inset-0 -z-10">
                  {/* No cover yet: the monogram, large and faint, instead of an empty panel. */}
                  {!cover && (
                    <LogoMark className="absolute -end-[12%] -top-[6%] h-[70%] w-auto text-accent opacity-15 transition-transform duration-700 ease-settle group-hover:scale-[1.04]" />
                  )}
                  {cover && (
                    <>
                      <Image
                        src={cover}
                        alt=""
                        fill
                        sizes="(min-width: 768px) 33vw, 100vw"
                        className="object-cover transition-transform duration-700 ease-settle group-hover:scale-[1.04]"
                      />
                      <div className="absolute inset-0 bg-linear-to-t from-scrim via-scrim/50 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 h-2/3 bg-linear-to-t from-scrim to-transparent" />
                    </>
                  )}
                </div>
                <div className="flex flex-col gap-3 p-6">
                  {project.organization && (
                    <p
                      className={cx(
                        "self-start rounded-control px-2.5 py-1 text-[12px] font-medium",
                        cover ? "bg-scrim" : "bg-bg text-ink-2",
                      )}
                    >
                      {project.organization}
                    </p>
                  )}
                  <h3 className="display-face text-[34px] md:text-[clamp(30px,2.6vw,40px)] [&:lang(ar)]:text-[26px] md:[&:lang(ar)]:text-[clamp(22px,1.9vw,30px)]">
                    <Link
                      href={`/projects/${project.slug}`}
                      className="text-current no-underline after:absolute after:inset-0 after:content-[''] focus-ring"
                    >
                      {project.title}
                    </Link>
                  </h3>
                  {project.keyResult && (
                    <p className="type-small text-pretty opacity-90">
                      <span className="font-semibold">{tRecord("whatChanged")}</span>
                      {": "}
                      <span>{project.keyResult}</span>
                    </p>
                  )}
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </HomeSectionShell>
  );
}
