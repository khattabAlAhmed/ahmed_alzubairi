"use client";

import type { AdminLibraryPhoto } from "@repo/shared";
import { useLocale, useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";
import { Select } from "@/components/ui";
import { albumsOf, NO_ALBUM } from "./api";

/** The album filter above a grid: every album, no album, or one album. */
export function AlbumFilter({
  photos,
  value,
  onChange,
}: {
  photos: readonly AdminLibraryPhoto[];
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("DashboardLibrary.filter");
  const locale = useLocale();
  const albums = albumsOf(photos, locale);
  const hasNoAlbum = photos.some((photo) => photo.album === null);
  if (albums.length === 0) return null;
  return (
    <Select label={t("label")} value={value} onChange={(event) => onChange(event.target.value)} className="max-w-sm">
      <option value="">{t("all")}</option>
      {albums.map((album) => (
        <option key={album} value={album}>
          {album}
        </option>
      ))}
      {hasNoAlbum && <option value={NO_ALBUM}>{t("none")}</option>}
    </Select>
  );
}

/**
 * The library's thumbnails. Signed Storage URLs, so plain `<img>`: next/image's
 * loader takes public media only. File names and albums render as text (§9).
 */
export function PhotoGrid({
  photos,
  renderActions,
}: {
  photos: readonly AdminLibraryPhoto[];
  renderActions: (photo: AdminLibraryPhoto, labelId: string) => ReactNode;
}) {
  return (
    <ul className="grid grid-cols-2 items-start gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {photos.map((photo) => (
        <PhotoTile key={photo.id} photo={photo} renderActions={renderActions} />
      ))}
    </ul>
  );
}

function PhotoTile({
  photo,
  renderActions,
}: {
  photo: AdminLibraryPhoto;
  renderActions: (photo: AdminLibraryPhoto, labelId: string) => ReactNode;
}) {
  const t = useTranslations("DashboardLibrary.photo");
  const labelId = useId();
  return (
    <li className="flex min-w-0 flex-col border border-line bg-bg" aria-labelledby={labelId}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo.thumbUrl}
        alt=""
        loading="lazy"
        decoding="async"
        className="aspect-[4/3] w-full bg-surface object-cover"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-2.5">
        <p id={labelId} className="truncate text-sm font-semibold" dir="auto" title={photo.fileName}>
          {photo.fileName}
        </p>
        <p className="truncate text-xs text-ink-2" dir="auto">
          {photo.album ?? t("noAlbum")}
        </p>
        <div className="flex flex-wrap items-center gap-2">{renderActions(photo, labelId)}</div>
      </div>
    </li>
  );
}
