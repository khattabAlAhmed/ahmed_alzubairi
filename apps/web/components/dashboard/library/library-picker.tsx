"use client";

import type { AdminLibraryPhoto } from "@repo/shared";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Dialog } from "@/components/feedback/dialog";
import { Button } from "@/components/ui";
import { copyPhotoForUse, filterByAlbum, shownAlbum, useLibraryPhotos } from "./api";
import { AlbumFilter, PhotoGrid } from "./photo-grid";

/**
 * «اختر من المكتبة» beside an image field (§6.27): picks a library photo,
 * copies it to public media without its metadata, and hands the new key to
 * the field. The route checks `content.manage` again.
 */
export function LibraryPicker({
  onPicked,
  disabled = false,
}: {
  onPicked: (key: string) => void;
  /** True while the field's own upload runs. The open dialog is modal, so the reverse can't happen. */
  disabled?: boolean;
}) {
  const t = useTranslations("DashboardLibrary.picker");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" disabled={disabled} onClick={() => setOpen(true)}>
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

/** Mounted only while open, so each opening starts fresh. */
function PickerDialog({
  onClose,
  onPicked,
}: {
  onClose: () => void;
  onPicked: (key: string) => void;
}) {
  const t = useTranslations("DashboardLibrary");
  const { load } = useLibraryPhotos();
  const [chosenAlbum, setAlbum] = useState("");
  const [using, setUsing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
  const album = shownAlbum(photos, chosenAlbum);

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
