// @vitest-environment jsdom
import type { AdminLibraryPhoto } from "@repo/shared";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import arLibrary from "@/messages/ar/DashboardLibrary.json";
import enLibrary from "@/messages/en/DashboardLibrary.json";
import enWorkspace from "@/messages/en/Workspace.json";
import {
  albumsOf,
  copyPhotoForUse,
  deletePhoto,
  filterByAlbum,
  libraryFileProblem,
  NO_ALBUM,
  uploadToLibrary,
} from "./api";
import { LibraryManager } from "./library-manager";
import { LibraryPicker } from "./library-picker";

const fetchMock = vi.fn<typeof fetch>();
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";
const photo = (fields: Partial<AdminLibraryPhoto>): AdminLibraryPhoto => ({
  id: ID_A,
  fileName: "summit.jpg",
  album: "Nairobi 2023",
  mime: "image/jpeg",
  sizeBytes: 1000,
  createdAt: "2026-12-07T19:00:00Z",
  url: "https://storage.example/sign/library/a.jpg?token=1",
  thumbUrl: "https://storage.example/sign/library/thumbs/a.jpg?token=1",
  ...fields,
});
const PHOTOS = [photo({}), photo({ id: ID_B, fileName: "aden.jpg", album: null })];

function renderWithIntl(node: React.ReactNode, locale: "en" | "ar" = "en") {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={{ DashboardLibrary: locale === "en" ? enLibrary : arLibrary, Workspace: enWorkspace }}
    >
      {node}
    </NextIntlClientProvider>,
  );
}

describe("library helpers", () => {
  it("list albums once each, sorted", () => {
    expect(albumsOf([photo({ album: "B" }), photo({ album: "A" }), photo({ album: "B" }), photo({ album: null })], "en")).toEqual([
      "A",
      "B",
    ]);
  });

  it("filter by every album, no album, or one album", () => {
    expect(filterByAlbum(PHOTOS, "")).toHaveLength(2);
    expect(filterByAlbum(PHOTOS, NO_ALBUM).map((p) => p.id)).toEqual([ID_B]);
    expect(filterByAlbum(PHOTOS, "Nairobi 2023").map((p) => p.id)).toEqual([ID_A]);
  });

  it.each([
    ["a.jpg", "image/jpeg", 1000, null],
    ["a.png", "image/png", 1000, null],
    ["a.pdf", "application/pdf", 1000, "fileType"],
    ["a.gif", "image/gif", 1000, "fileType"],
    ["a.jpg", "image/jpeg", 10 * 1024 * 1024 + 1, "fileSize"],
  ] as const)("checks %s (%s, %d bytes) before upload", (name, type, size, problem) => {
    const file = new File(["x"], name, { type });
    Object.defineProperty(file, "size", { value: size });
    expect(libraryFileProblem(file)).toBe(problem);
  });
});

describe("library calls", () => {
  it("upload to the library target, then record the photo with its album", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ url: "https://storage.example/upload", key: "pending/k.jpg" }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(json({ key: "k.jpg" }))
      .mockResolvedValueOnce(json({ id: ID_A }));
    const file = new File(["x"], "summit.jpg", { type: "image/jpeg" });
    const result = await uploadToLibrary(file, "Nairobi 2023");
    expect(result).toEqual({ ok: true, body: { id: ID_A } });
    const bodies = fetchMock.mock.calls.map(([, init]) => (typeof init?.body === "string" ? JSON.parse(init.body) : null));
    expect(bodies[0]).toMatchObject({ target: "library", fileName: "summit.jpg", mime: "image/jpeg" });
    expect(fetchMock.mock.calls[3]?.[0]).toBe("/api/admin/library");
    expect(bodies[3]).toEqual({ key: "k.jpg", fileName: "summit.jpg", album: "Nairobi 2023" });
  });

  it("stop before recording when the upload is refused", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { code: "file_type_not_allowed", message: "Not allowed" } }, 415));
    const result = await uploadToLibrary(new File(["x"], "a.jpg", { type: "image/jpeg" }), null);
    expect(result).toEqual({ ok: false, message: "Not allowed" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("use a photo through its own route", async () => {
    fetchMock.mockResolvedValueOnce(json({ key: "new.jpg" }));
    expect(await copyPhotoForUse(ID_A)).toEqual({ ok: true, body: { key: "new.jpg" } });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`/api/admin/library/${ID_A}/use`);
  });

  it("delete through the shared delete route, confirmed with the id", async () => {
    fetchMock.mockResolvedValueOnce(json({ ok: true }));
    await deletePhoto(ID_A);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(`/api/admin/library_photos/${ID_A}`);
    expect(init?.method).toBe("DELETE");
    expect(JSON.parse(String(init?.body))).toEqual({ confirm: ID_A });
  });
});

describe("LibraryManager", () => {
  it("shows the photos by album, as text", async () => {
    fetchMock.mockImplementation(async () => json({ photos: PHOTOS }));
    renderWithIntl(<LibraryManager canDelete={false} />);
    expect(await screen.findByText("summit.jpg")).toBeTruthy();
    expect(screen.getByText("2 photos")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Show album"), { target: { value: NO_ALBUM } });
    expect(screen.queryByText("summit.jpg")).toBeNull();
    expect(screen.getByText("aden.jpg")).toBeTruthy();
    expect(screen.getByText("1 photo")).toBeTruthy();
  });

  it("offers delete only with data.delete", async () => {
    fetchMock.mockImplementation(async () => json({ photos: PHOTOS }));
    const { unmount } = renderWithIntl(<LibraryManager canDelete={false} />);
    await screen.findByText("summit.jpg");
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    unmount();
    renderWithIntl(<LibraryManager canDelete />);
    await screen.findByText("summit.jpg");
    expect(screen.getAllByRole("button", { name: "Delete" })).toHaveLength(2);
  });

  it("says so when the library is empty or can't load", async () => {
    fetchMock.mockResolvedValueOnce(json({ photos: [] }));
    const { unmount } = renderWithIntl(<LibraryManager canDelete={false} />);
    expect(await screen.findByText("The library is empty")).toBeTruthy();
    unmount();
    fetchMock.mockResolvedValueOnce(json({ error: { code: "forbidden", message: "No" } }, 403));
    renderWithIntl(<LibraryManager canDelete={false} />);
    expect((await screen.findByRole("alert")).textContent).toBe(enLibrary.loadFailed);
  });

  it("moves a photo out of its album", async () => {
    fetchMock.mockImplementation(async (url, init) =>
      init?.method === "PATCH" ? json({ ok: true }) : json({ photos: PHOTOS }),
    );
    renderWithIntl(<LibraryManager canDelete={false} />);
    await screen.findByText("summit.jpg");
    const tile = screen.getByText("summit.jpg").closest("li") as HTMLElement;
    fireEvent.click(within(tile).getByRole("button", { name: "Move to album" }));
    fireEvent.change(within(tile).getByRole("textbox"), { target: { value: "  " } });
    await act(async () => {
      fireEvent.click(within(tile).getByRole("button", { name: "Save" }));
    });
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === "PATCH");
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ id: ID_A, album: null });
  });

  it("refuses a PDF before uploading anything", async () => {
    fetchMock.mockImplementation(async () => json({ photos: [] }));
    renderWithIntl(<LibraryManager canDelete={false} />);
    await screen.findByText("The library is empty");
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "a.pdf", { type: "application/pdf" })] } });
    expect(screen.getByRole("alert").textContent).toBe(enLibrary.upload.fileType);
    expect((screen.getByRole("button", { name: "Upload" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("reads in Arabic", async () => {
    fetchMock.mockImplementation(async () => json({ photos: PHOTOS }));
    renderWithIntl(<LibraryManager canDelete={false} />, "ar");
    await screen.findByText("summit.jpg");
    expect(screen.getAllByText("بلا ألبوم").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("عرض ألبوم")).toBeTruthy();
    expect(screen.getAllByText("نقل إلى ألبوم").length).toBeGreaterThan(0);
  });
});

describe("LibraryPicker", () => {
  it("copies the chosen photo and hands its new key to the field", async () => {
    fetchMock.mockImplementation(async (url) =>
      String(url).endsWith("/use") ? json({ key: "public-copy.jpg" }) : json({ photos: PHOTOS }),
    );
    const onPicked = vi.fn();
    renderWithIntl(<LibraryPicker onPicked={onPicked} />);
    fireEvent.click(screen.getByRole("button", { name: "Choose from library" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText("aden.jpg");
    const tile = within(dialog).getByText("aden.jpg").closest("li") as HTMLElement;
    await act(async () => {
      fireEvent.click(within(tile).getByRole("button", { name: "Use" }));
    });
    await waitFor(() => expect(onPicked).toHaveBeenCalledWith("public-copy.jpg"));
    expect(fetchMock.mock.calls.some(([url]) => url === `/api/admin/library/${ID_B}/use`)).toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the dialog open with the server's message when the copy fails", async () => {
    fetchMock.mockImplementation(async (url) =>
      String(url).endsWith("/use")
        ? json({ error: { code: "not_found", message: "Gone" } }, 404)
        : json({ photos: PHOTOS }),
    );
    const onPicked = vi.fn();
    renderWithIntl(<LibraryPicker onPicked={onPicked} />);
    fireEvent.click(screen.getByRole("button", { name: "Choose from library" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText("aden.jpg");
    await act(async () => {
      fireEvent.click(within(dialog).getAllByRole("button", { name: "Use" })[0] as HTMLElement);
    });
    expect((await within(dialog).findByRole("alert")).textContent).toBe("Gone");
    expect(onPicked).not.toHaveBeenCalled();
  });

  it("says the library is empty", async () => {
    fetchMock.mockImplementation(async () => json({ photos: [] }));
    renderWithIntl(<LibraryPicker onPicked={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Choose from library" }));
    expect(await screen.findByText(enLibrary.picker.empty)).toBeTruthy();
  });
});
