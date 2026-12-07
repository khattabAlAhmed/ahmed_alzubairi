import { MilestoneRows } from "@/components/public/pages/identity";
import type { HomeStat } from "@/lib/content";
import { HomeSectionShell } from "./section";

/**
 * §6.2, «محطات وإنجازات» (Ahmed's review, 2026-12-06): each quick stat is a
 * milestone, its value a year or a figure («2023», «منذ 2020») and its label
 * what happened. Static: nothing counts up. Rows come from `home_stats`,
 * never from code.
 */
export function StatsSection({
  heading,
  intro,
  stats,
}: {
  heading: string;
  intro?: string;
  stats: HomeStat[];
}) {
  return (
    <HomeSectionShell sectionKey="stats" heading={heading} intro={intro}>
      <MilestoneRows stats={stats} />
    </HomeSectionShell>
  );
}
