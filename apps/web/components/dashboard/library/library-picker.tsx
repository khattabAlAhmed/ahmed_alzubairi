"use client";

import type { AdminLibraryPhoto } from "@repo/shared";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Dialog } from "@/components/feedback/dialog";
import { Button } from "@/components/ui";
import { copyPhotoForUse, fetchLibrary, filterByAlbum } from "./api";
import { AlbumFilter, PhotoGrid } from "./photo-grid";

/**
 * «اختر من المكتبة» beside an image field (§6.27): picks a library photo,
 * copies it to public media without its metadata, and hands the new key to
 * the field. The route checks `content.manage` again.
 */
export function LibraryPicker({ onPicked }: { onPicked: (key: string) => void }) {
  const t = useTranslations("DashboardLibrary.picker");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        {t("open")}
      </Button>
      {open && (
        <PickerDialog
          onClose={() => setOpen(false)}
          onPicked={(key) => {
            setOpen(false);
            onPicked(key);
          }}
        />
      )}
    </>
  );
}

type Load = { state: "loading" } | { state: "failed" } | { state: "ready"; photos: AdminLibraryPhoto[] };

/** Mounted only while open, so each opening starts fresh. */
function PickerDialog({
  onClose,
  onPicked,
}: {
  onClose: () => void;
  onPicked: (key: string) => void;
}) {
  const t = useTranslations("DashboardLibrary");
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [album, setAlbum] = useState("");
  const [using, setUsing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void fetchLibrary().then((photos) => {
      if (live) setLoad(photos ? { state: "ready", photos } : { state: "failed" });
    });
    return () => {
      live = false;
    };
  }, []);

  async function use(photo: AdminLibraryPhoto) {
    setUsing(photo.id);
    setError(null);
    const result = await copyPhotoForUse(photo.id);
    setUsing(null);
    if (!result.ok) {
      setError(result.message ?? t("picker.failed"));
      return;
    }
    onPicked(result.body.key);
  }

  const photos = load.state === "ready" ? load.photos : [];

  return (
    <Dialog
      open
      onClose={onClose}
      busy={using !== null}
      title={t("picker.title")}
      size="wide"
      footer={
        <Button variant="secondary" onClick={onClose} disabled={using !== null}>
          {t("picker.cancel")}
        </Button>
      }
    >
      <p>{t("picker.intro")}</p>
      {load.state === "loading" && <p role="status">{t("loading")}</p>}
      {load.state === "failed" && (
        <p role="alert" className="font-semibold text-danger">
          {t("loadFailed")}
        </p>
      )}
      {load.state === "ready" && photos.length === 0 && <p>{t("picker.empty")}</p>}
      {photos.length > 0 && (
        <>
          <AlbumFilter photos={photos} value={album} onChange={setAlbum} />
          <div className="max-h-[60vh] overflow-y-auto">
            <PhotoGrid
              photos={filterByAlbum(photos, album)}
              renderActions={(photo, labelId) => (
                <Button
                  size="sm"
                  aria-describedby={labelId}
                  loading={using === photo.id}
                  loadingLabel={t("picker.using")}
                  disabled={using !== null}
                  onClick={() => void use(photo)}
                >
                  {t("picker.choose")}
                </Button>
              )}
            />
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="font-semibold text-danger">
          {error}
        </p>
      )}
    </Dialog>
  );
}
