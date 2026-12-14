/*
 * The color roles, for the swatches and the contrast table only. The values
 * the site uses live in app/globals.css; a test checks the two agree.
 */
export const COLOR_ROLES = [
  { key: "bg", token: "--bg", light: "#eeede8", dark: "#0e1013" },
  { key: "surface", token: "--surface", light: "#f7f6f2", dark: "#16191e" },
  { key: "surfaceHover", token: "--surface-hover", light: "#e4e3dc", dark: "#1d2127" },
  { key: "accentWash", token: "--accent-wash", light: "#dcdef2", dark: "#1b2048" },
  { key: "ink", token: "--ink", light: "#14171a", dark: "#eeede8" },
  { key: "ink2", token: "--ink-2", light: "#53575a", dark: "#a4a7a2" },
  { key: "line", token: "--line", light: "#c9c7be", dark: "#2a2e35" },
  { key: "lineStrong", token: "--line-strong", light: "#7c7b74", dark: "#6e727a" },
  { key: "rule", token: "--rule", light: "#14171a", dark: "#eeede8" },
  { key: "accent", token: "--accent", light: "#3346ff", dark: "#8f99ff" },
  { key: "onAccent", token: "--on-accent", light: "#ffffff", dark: "#0e1013" },
  { key: "success", token: "--success", light: "#2c6541", dark: "#7fc19a" },
  { key: "warning", token: "--warning", light: "#7a5000", dark: "#e0b45c" },
  { key: "danger", token: "--danger", light: "#a3322a", dark: "#f0928a" },
  { key: "info", token: "--info", light: "#2a5585", dark: "#8db8e6" },
] as const;

export type ColorKey = (typeof COLOR_ROLES)[number]["key"];

/**
 * Every pair that carries text or a focus ring, with the WCAG minimum it must
 * pass: 4.5 for text, 3 for the focus ring and meaningful edges.
 */
export const CONTRAST_PAIRS: { fg: ColorKey; bg: ColorKey; min: 3 | 4.5 }[] = [
  { fg: "ink", bg: "bg", min: 4.5 },
  { fg: "ink", bg: "surface", min: 4.5 },
  { fg: "ink", bg: "accentWash", min: 4.5 },
  { fg: "ink2", bg: "bg", min: 4.5 },
  { fg: "ink2", bg: "surface", min: 4.5 },
  { fg: "ink2", bg: "surfaceHover", min: 4.5 },
  { fg: "accent", bg: "bg", min: 4.5 },
  { fg: "accent", bg: "surface", min: 4.5 },
  { fg: "accent", bg: "accentWash", min: 4.5 },
  { fg: "onAccent", bg: "accent", min: 4.5 },
  { fg: "success", bg: "bg", min: 4.5 },
  { fg: "warning", bg: "bg", min: 4.5 },
  { fg: "danger", bg: "bg", min: 4.5 },
  { fg: "danger", bg: "surface", min: 4.5 },
  { fg: "info", bg: "bg", min: 4.5 },
  { fg: "lineStrong", bg: "bg", min: 3 },
];

export function roleHex(key: ColorKey, theme: "light" | "dark"): string {
  const role = COLOR_ROLES.find((item) => item.key === key);
  if (!role) throw new Error(`Unknown color role ${key}`);
  return role[theme];
}
