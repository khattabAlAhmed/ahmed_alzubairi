import "server-only";
import type { Locale } from "@repo/shared";
import { OPTIONAL_SECTIONS, type OptionalSection } from "@/components/nav-items";
import { getPartners, getTestimonials } from "./clients";
import { getCourses } from "./courses";
import { getPublicDocuments } from "./documents";
import { getFaqs } from "./faqs";
import { getMediaItems } from "./media";
import { getPosts } from "./posts";
import { getResources } from "./resources";

/** Does the section have anything public in this language? Each read is cached by its own tag. */
const CHECKS: Record<OptionalSection, (locale: Locale) => Promise<boolean>> = {
  documents: async (locale) => (await getPublicDocuments(locale)).length > 0,
  blog: async (locale) => (await getPosts(locale, { pageSize: 1 })).total > 0,
  training: async (locale) => (await getCourses(locale)).length > 0,
  resources: async (locale) => (await getResources(locale)).length > 0,
  media: async (locale) => (await getMediaItems(locale)).length > 0,
  clients: async (locale) => {
    const [partners, testimonials] = await Promise.all([getPartners(locale), getTestimonials(locale)]);
    return partners.length + testimonials.length > 0;
  },
  faq: async (locale) => (await getFaqs(locale)).length > 0,
};

/**
 * The optional sections with something published in this language, so the
 * header, menu and footer link only to pages that aren't empty. A read that
 * fails counts as filled: a link to a page that then shows its own error is
 * better than a section that silently disappears.
 */
export async function getFilledSections(locale: Locale): Promise<OptionalSection[]> {
  const results = await Promise.allSettled(OPTIONAL_SECTIONS.map((section) => CHECKS[section](locale)));
  return OPTIONAL_SECTIONS.filter((_, index) => {
    const result = results[index];
    return result.status === "rejected" || result.value;
  });
}
