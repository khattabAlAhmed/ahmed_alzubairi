import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { formatNumber } from "@/components/public/home/format";
import { CONTACT_SERVICE_PARAM, ContactChannels, ContactForm } from "@/components/public/contact";
import { CONTAINER, PageHero } from "@/components/public/parts";
import { MAIN_CONTENT_ID } from "@/components/skip-link";
import { cx, INLINE_LINK } from "@/components/ui/cx";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { CONSULTATION_HREF } from "@/components/nav-items";
import { RETURN_PARAM } from "@/lib/auth/return-path";
import { getService, getSiteSettings } from "@/lib/content";
import { staticPageMetadata } from "@/lib/seo/static-pages";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  return staticPageMetadata(locale, "contact");
}

/** The service a service page linked from, as its title in this language, or undefined. */
async function serviceSubject(slug: string | string[] | undefined, locale: "ar" | "en"): Promise<string | undefined> {
  if (typeof slug !== "string" || slug.length === 0 || slug.length > 200) return undefined;
  try {
    return (await getService(slug, locale))?.title;
  } catch {
    // The prefill is a convenience: a failed read leaves the subject empty.
    return undefined;
  }
}

/**
 * §6.14, the ContactForm board: the page header, the form on the start side,
 * and beside it the direct channels and what happens after writing. No
 * account needed, and no response-time promise. Every invitation on the site
 * leads here (Ahmed's review, 2026-12-06: first contact without an account).
 */
export default async function ContactPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  // Renders on request: the build never reads Supabase. Reads stay cached by tag.
  await connection();
  const [t, tPages, { Contact }, settings, subject] = await Promise.all([
    getTranslations({ locale, namespace: "Contact" }),
    getTranslations({ locale, namespace: "Pages" }),
    getMessages({ locale }),
    getSiteSettings(),
    searchParams.then((query) => serviceSubject(query[CONTACT_SERVICE_PARAM], locale)),
  ]);
  const steps = [tPages("ctaSteps.write"), tPages("ctaSteps.reply"), tPages("ctaSteps.meet")];

  return (
    <main id={MAIN_CONTENT_ID} className="flex-1">
      <PageHero
        eyebrow={t("title")}
        title={t("heading")}
        intro={
          <p>
            {t.rich("lead", {
              // After signing in, straight to the consultations, as the sentence says.
              signIn: (chunks) => (
                <Link
                  href={{ pathname: "/sign-in", query: { [RETURN_PARAM]: `/${locale}${CONSULTATION_HREF}` } }}
                  className={INLINE_LINK}
                >
                  {chunks}
                </Link>
              ),
            })}
          </p>
        }
      />
      <div className={cx(CONTAINER, "grid gap-12 pb-section lg:grid-cols-12 lg:gap-gutter")}>
        <div className="min-w-0 lg:col-span-7">
          {/* The form is a client component: it gets only its own namespace. */}
          <NextIntlClientProvider messages={{ Contact }}>
            <ContactForm defaultSubject={subject} />
          </NextIntlClientProvider>
        </div>
        <aside className="flex min-w-0 flex-col gap-8 lg:col-span-4 lg:col-start-9">
          <ContactChannels settings={settings} />
          <section aria-labelledby="contact-next">
            <h2 id="contact-next" className="type-small mb-2 font-medium text-ink-2">
              {tPages("ctaStepsLabel")}
            </h2>
            <ol>
              {steps.map((step, index) => (
                <li
                  key={step}
                  className="type-small grid grid-cols-[28px_minmax(0,1fr)] gap-2.5 border-b border-line py-2.5 first:border-t"
                >
                  <span aria-hidden="true" className="font-medium text-ink-2 tabular-nums">
                    {formatNumber(index + 1, locale)}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </main>
  );
}
