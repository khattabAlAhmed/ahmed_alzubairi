import { PERMISSIONS } from "@repo/shared";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { holdsPermission } from "@/components/dashboard/access";
import { sectionAccess } from "@/components/dashboard/gate";
import { LibraryManager } from "@/components/dashboard/library/library-manager";
import { Refusal } from "@/components/dashboard/refusal";
import { PageHeader } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireTeamMember } from "@/lib/auth/gates";

/**
 * «مكتبة الصور» (§6.27). Needs `content.manage`, checked here on the server;
 * every library route checks it again. Delete shows only with `data.delete`.
 */
export default async function LibraryPage({ params }: { params: Promise<{ locale: string }> }) {
  await requireTeamMember(params, "/dashboard/content/library");
  const access = await sectionAccess(params, PERMISSIONS.CONTENT_MANAGE);
  if (!access.allowed) return <Refusal />;

  const [t, tc, all, canDelete] = await Promise.all([
    getTranslations("DashboardLibrary"),
    getTranslations("DashboardContent"),
    getMessages(),
    holdsPermission(PERMISSIONS.DATA_DELETE, access.locale),
  ]);

  return (
    <div className="space-y-6">
      <Link href="/dashboard/content" className="text-sm font-semibold underline-offset-4 hover:underline">
        {tc("list.title")}
      </Link>
      <PageHeader title={t("title")} intro={t("intro")} />
      {/* The browser gets only the namespaces the library uses. */}
      <NextIntlClientProvider
        locale={access.locale}
        messages={{ DashboardLibrary: all.DashboardLibrary, Workspace: all.Workspace }}
      >
        <LibraryManager canDelete={canDelete} />
      </NextIntlClientProvider>
    </div>
  );
}
