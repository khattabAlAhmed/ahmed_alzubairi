import "server-only";
import type { Database } from "@repo/db";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceClient } from "@/lib/supabase/service";

type Client = SupabaseClient<Database>;

/**
 * `full_name` by user id, for ids the member's own reads already returned.
 * The service client is used because a member who may see a consultation may not
 * see its client's profile (§5); the page checked the permission first.
 */
export async function profileNames(
  ids: readonly string[],
  service: Client = createServiceClient(),
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const unique = [...new Set(ids)];
  if (unique.length === 0) return names;
  const { data, error } = await service
    .from("profiles")
    .select("clerk_user_id, full_name")
    .in("clerk_user_id", unique);
  if (error) throw new Error(`profile names read failed: ${error.code}`);
  for (const row of data) names.set(row.clerk_user_id, row.full_name);
  return names;
}
