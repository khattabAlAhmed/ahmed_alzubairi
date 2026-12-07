"use client";

import type { AdminLibraryPhoto } from "@repo/shared";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button, Card, FileInput, TextField } from "@/components/ui";
import { ConfirmTwice } from "@/components/workspace";
import {
  deletePhoto,
  fetchLibrary,
  filterByAlbum,
  LIBRARY_ACCEPT,
  libraryFileProblem,
  movePhoto,
  uploadToLibrary,
} from "./api";
import { AlbumFilter, PhotoGrid } from "./photo-grid";

type Load = { state: "loading" } | { state: "failed" } | { state: "ready"; photos: AdminLibraryPhoto[] };

/**
 * «مكتبة الصور» (§6.27): add photos into an album, browse by album, move a
 * photo, and delete one with `data.delete`. Every route checks again.
 */
export function LibraryManager({ canDelete }: { canDelete: boolean }) {
  const t = useTranslations("DashboardLibrary");
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [album, setAlbum] = useState("");

  const reload = useCallback(async () => {
    const photos = await fetchLibrary();
    setLoad(photos ? { state: "ready", photos } : { state: "failed" });
  }, []);

  useEffect(() => {
    let live = true;
    void fetchLibrary().then((photos) => {
      if (live) setLoad(photos ? { state: "ready", photos } : { state: "failed" });
    });
    return () => {
      live = false;
    };
  }, []);

  const photos = load.state === "ready" ? load.photos : [];
  const shown = filterByAlbum(photos, album);

  return (
    <div className="space-y-6">
      <UploadForm onUploaded={reload} />
      {load.state === "loading" && (
        <p role="status" className="text-sm text-ink-2">
          {t("loading")}
        </p>
      )}
      {load.state === "failed" && (
        <p role="alert" className="text-sm font-semibold text-danger">
          {t("loadFailed")}
        </p>
      )}
      {load.state === "ready" && photos.length === 0 && (
        <Card as="section">
          <h2 className="text-xl">{t("empty.title")}</h2>
          <p className="mt-2 text-ink-2">{t("empty.text")}</p>
        </Card>
      )}
      {photos.length > 0 && (
        <section className="space-y-4" aria-label={t("title")}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <AlbumFilter photos={photos} value={album} onChange={setAlbum} />
            <p role="status" className="text-sm text-ink-2">
              {t("count", { total: shown.length })}
            </p>
          </div>
          <PhotoGrid
            photos={shown}
            renderActions={(photo) => <PhotoActions photo={photo} canDelete={canDelete} onChanged={reload} />}
          />
        </section>
      )}
    </div>
  );
}

function UploadForm({ onUploaded }: { onUploaded: () => Promise<void> }) {
  const t = useTranslations("DashboardLibrary.upload");
  const [files, setFiles] = useState<File[]>([]);
  const [album, setAlbum] = useState("");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<{ added: number; failed: string[] } | null>(null);

  function pick(picked: File[]) {
    const bad = picked.map(libraryFileProblem).find((reason) => reason !== null);
    setProblem(bad ? t(bad) : null);
    setFiles(bad ? [] : picked);
    setOutcome(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (files.length === 0 || progress) return;
    const name = album.trim() === "" ? null : album.trim();
    const failed: string[] = [];
    setOutcome(null);
    for (const [index, file] of files.entries()) {
      setProgress({ done: index, total: files.length });
      const result = await uploadToLibrary(file, name);
      if (!result.ok) failed.push(file.name);
    }
    setProgress(null);
    setOutcome({ added: files.length - failed.length, failed });
    setFiles([]);
    await onUploaded();
  }

  return (
    <Card as="section">
      <h2 className="text-xl">{t("heading")}</h2>
      <form className="mt-4 grid gap-4 md:grid-cols-2" onSubmit={(event) => void submit(event)}>
        <FileInput
          label={t("files")}
          prompt={t("prompt")}
          browse={t("browse")}
          dropHere={t("dropHere")}
          types="JPG · PNG"
          limits={t("limits")}
          accept={LIBRARY_ACCEPT}
          multiple
          disabled={progress !== null}
          onFiles={pick}
        >
          {files.length > 0 && (
            <p role="status" className="text-sm text-ink-2">
              {t("picked", { count: files.length })}
            </p>
          )}
          {problem && (
            <p role="alert" className="text-sm font-semibold text-danger">
              {problem}
            </p>
          )}
        </FileInput>
        <TextField
          label={t("album")}
          hint={t("albumHint")}
          value={album}
          maxLength={200}
          dir="auto"
          onChange={(event) => setAlbum(event.target.value)}
        />
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <Button type="submit" disabled={files.length === 0} loading={progress !== null} loadingLabel={t("submit")}>
            {t("submit")}
          </Button>
          <p role="status" className="text-sm text-ink-2">
            {progress && t("busy", { done: progress.done + 1, total: progress.total })}
            {outcome && outcome.added > 0 && t("done", { count: outcome.added })}
          </p>
        </div>
        {outcome && outcome.failed.length > 0 && (
          <p role="alert" className="text-sm font-semibold text-danger md:col-span-2" dir="auto">
            {t("someFailed", { count: outcome.failed.length, names: outcome.failed.join("، ") })}
          </p>
        )}
      </form>
    </Card>
  );
}

function PhotoActions({
  photo,
  canDelete,
  onChanged,
}: {
  photo: AdminLibraryPhoto;
  canDelete: boolean;
  onChanged: () => Promise<void>;
}) {
  const t = useTranslations("DashboardLibrary");
  const [moving, setMoving] = useState(false);
  const [album, setAlbum] = useState(photo.album ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [deleting, setDeleting] = useState(false);

  async function move(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    const result = await movePhoto(photo.id, album.trim() === "" ? null : album.trim());
    setBusy(false);
    if (!result.ok) {
      setError(result.message ?? t("photo.moveFailed"));
      return;
    }
    setMoving(false);
    await onChanged();
  }

  async function remove() {
    setBusy(true);
    setError(undefined);
    const result = await deletePhoto(photo.id);
    setBusy(false);
    if (!result.ok) {
      setError(result.message ?? t("delete.failed"));
      return;
    }
    setDeleting(false);
    await onChanged();
  }

  return (
    <>
      <a
        href={photo.url}
        target="_blank"
        rel="noopener noreferrer"
        className="w-full text-sm text-accent underline decoration-1 underline-offset-4 focus-ring"
      >
        {t("photo.open")} <span className="sr-only">{t("photo.opensInNewTab")}</span>
      </a>
      <Button variant="quiet" size="sm" onClick={() => setMoving((open) => !open)} aria-expanded={moving}>
        {t("photo.move")}
      </Button>
      {canDelete && (
        <Button variant="quiet" size="sm" onClick={() => setDeleting(true)}>
          {t("delete.button")}
        </Button>
      )}
      {moving && (
        <form className="flex w-full flex-col gap-2" onSubmit={(event) => void move(event)}>
          <TextField
            label={t("photo.move")}
            hint={t("photo.moveHint")}
            value={album}
            maxLength={200}
            dir="auto"
            onChange={(event) => setAlbum(event.target.value)}
          />
          <Button type="submit" size="sm" loading={busy} loadingLabel={t("photo.save")}>
            {t("photo.save")}
          </Button>
        </form>
      )}
      {error && !deleting && (
        <p role="alert" className="w-full text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      <ConfirmTwice
        open={deleting}
        onCancel={() => {
          setDeleting(false);
          setError(undefined);
        }}
        onConfirm={() => void remove()}
        title={t("delete.title")}
        question={t("delete.question", { name: photo.fileName })}
        word={t("delete.word")}
        confirmLabel={busy ? t("delete.busy") : t("delete.confirm")}
        busy={busy}
        error={error}
      />
    </>
  );
}
