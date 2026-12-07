import "server-only";
import { PERMISSIONS } from "@repo/shared";
import { NextResponse } from "next/server";
import { localeFromReferer } from "@/lib/auth/paths";
import { createServiceClient } from "@/lib/supabase/service";
import { createUserClient } from "@/lib/supabase/user";
import { writeAudit, type AuditEntry } from "../audit";
import { baseError, requirePermission, type PermissionDeps } from "../permissions";
import {
  createLibraryPhoto,
  listLibraryPhotos,
  updateLibraryPhoto,
  copyLibraryPhotoToPublic,
  type LibraryImages,
  type LibraryStore,
} from "./handlers";
import { createLibraryStore, sharpImages } from "./store";

export type LibraryRouteDeps = {
  permission?: PermissionDeps;
  /** Called only after the permission check passed. */
  createStore: () => LibraryStore;
  images: LibraryImages;
  audit: (entry: AuditEntry) => Promise<void>;
};

const defaultDeps: LibraryRouteDeps = {
  createStore: () => createLibraryStore(createUserClient(), createServiceClient()),
  images: sharpImages,
  audit: (entry) => writeAudit(entry),
};

export type LibraryAction = "collection" | "use";

/**
 * `GET`, `POST` and `PATCH /api/admin/library`, and
 * `POST /api/admin/library/:id/use`, each with `content.manage` (§6.27, §8).
 */
export async function handleLibraryRequest(
  request: Request,
  action: LibraryAction,
  id?: string,
  deps: LibraryRouteDeps = defaultDeps,
): Promise<Response> {
  const locale = localeFromReferer(request.headers.get("referer"));
  const path = action === "use" ? "/api/admin/library/:id/use" : "/api/admin/library";
  try {
    const check = await requirePermission(PERMISSIONS.CONTENT_MANAGE, { locale, deps: deps.permission });
    if (!check.ok) return NextResponse.json(check.body, { status: check.status });

    const handlerDeps = {
      locale,
      userId: check.userId,
      store: deps.createStore(),
      images: deps.images,
      audit: deps.audit,
    };

    if (action === "use") {
      const result = await copyLibraryPhotoToPublic(id, handlerDeps);
      return NextResponse.json(result.body, { status: result.status });
    }
    if (request.method === "GET") {
      const result = await listLibraryPhotos(handlerDeps);
      return NextResponse.json(result.body, { status: result.status });
    }
    const body: unknown = await request.json().catch(() => undefined);
    const result =
      request.method === "POST"
        ? await createLibraryPhoto(body, handlerDeps)
        : await updateLibraryPhoto(body, handlerDeps);
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    // The error's message only: never a key, a file name or the body.
    console.error(`${request.method} ${path}`, error instanceof Error ? error.message : "error");
    const failure = baseError("internal_error", 500, locale);
    return NextResponse.json(failure.body, { status: failure.status });
  }
}
