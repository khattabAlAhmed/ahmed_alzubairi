import type { Locale } from "@repo/shared";
import { useTranslations } from "next-intl";
import { CONTAINER } from "@/components/public/parts";
import { ACCENT_BAND_INNER, cx, ON_ACCENT_SCOPE } from "@/components/ui/cx";
import { Letter, type LetterContent } from "@/components/voice/letter";
import { formatMonth } from "./format";

/**
 * §6.2, Ahmed's letter (the Letter board), right under the hero. The label
 * column says when it was written («كُتبت · مارس ٢٠٢٦», the month of its last
 * edit). While it's the placeholder text, the column shows the
 * «نص وتوقيع مؤقتان» tag instead of a date. No photo, and no signature until
 * a real scan is uploaded: his name in text signs it (Ahmed's review,
 * 2026-12-06).
 */
export function LetterSection({
  content,
  writtenAt,
  locale,
}: {
  content: LetterContent;
  writtenAt: string | null;
  locale: Locale;
}) {
  const t = useTranslations("Home");
  const meta =
    !content.isPlaceholder && writtenAt ? [{ term: t("letterWritten"), value: formatMonth(writtenAt, locale) }] : undefined;

  return (
    // Portrait: a cobalt band across the page, his words large.
    <div data-section="letter" className={cx(ON_ACCENT_SCOPE, "mt-section")}>
      <div className={cx(CONTAINER, ACCENT_BAND_INNER)}>
        <Letter content={content} meta={meta} large />
      </div>
    </div>
  );
}
