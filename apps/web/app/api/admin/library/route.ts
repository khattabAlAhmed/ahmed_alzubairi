import { handleLibraryRequest } from "@/lib/admin/library/route";

export async function GET(request: Request) {
  return handleLibraryRequest(request, "collection");
}

export async function POST(request: Request) {
  return handleLibraryRequest(request, "collection");
}

export async function PATCH(request: Request) {
  return handleLibraryRequest(request, "collection");
}
