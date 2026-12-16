import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans_Arabic, Instrument_Serif, Noto_Kufi_Arabic } from "next/font/google";

// DESIGN.md "Type" (Portrait, 2026-12-14). Each font only exposes a CSS
// variable here; globals.css builds the stacks and the language picks the
// scale, so no element needs a font class for body text.
//
// - Bricolage Grotesque: Latin text, and the condensed display (its `wdth`
//   and `opsz` axes), uppercase.
// - IBM Plex Sans Arabic: Arabic text. It follows Bricolage in every stack,
//   so the browser draws Arabic letters with it and Latin with Bricolage.
// - Noto Kufi Arabic: the Arabic display, heavy.
// - Instrument Serif: the italic accent word in English display lines. No
//   italics in Arabic: emphasis there is the accent color.
// - IBM Plex Mono: Latin data only.
//
// `subsets` only sets what gets preloaded. Every subset stays available
// through `unicode-range`, and the browser fetches a file only when the page
// uses a character from it. No font is preloaded (§13 Performance): with
// `display: swap` text paints at once in the size-adjusted fallback.

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: "variable",
  axes: ["opsz", "wdth"],
  variable: "--font-bricolage",
  display: "swap",
  preload: false,
});

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-arabic",
  display: "swap",
  preload: false,
});

const kufi = Noto_Kufi_Arabic({
  subsets: ["arabic"],
  weight: "variable",
  variable: "--font-kufi",
  display: "swap",
  preload: false,
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
  preload: false,
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
  preload: false,
});

export const fontVariables = [
  bricolage.variable,
  plexArabic.variable,
  kufi.variable,
  instrumentSerif.variable,
  ibmPlexMono.variable,
].join(" ");
