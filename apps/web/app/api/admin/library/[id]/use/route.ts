import { handleLibraryRequest } from "@/lib/admin/library/route";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  return handleLibraryRequest(request, "use", (await params).id);
}
