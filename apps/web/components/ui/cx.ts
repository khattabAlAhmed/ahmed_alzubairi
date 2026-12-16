/** Joins class names, skipping empty ones. */
export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

/**
 * One focus ring for every interactive component: the `focus-ring` utility in
 * globals.css (2px `focus`, 3px offset, solid; DESIGN.md "States").
 */
export const FOCUS_RING = "focus-ring";

/*
 * Class strings shared by client and server components. They live here, in a
 * plain module, because a constant exported from a "use client" file can't be
 * read on the server.
 */

/** A link inside running text: accent, a 1px underline that thickens on hover, ink-2 once visited. */
export const INLINE_LINK =
  "text-accent underline decoration-1 underline-offset-5 transition-state hover:decoration-2 visited:text-ink-2 focus-ring";

/** A navigation link: ink-2, ink on hover, and the current page in ink with a 2px accent underline. */
export const NAV_LINK =
  "py-1.5 text-ink-2 no-underline transition-state hover:text-ink focus-ring " +
  "aria-[current=page]:text-ink aria-[current=page]:shadow-[inset_0_-2px_0_var(--accent)]";

/*
 * The Tabs board: single choice, a hairline under the row, and the chosen tab
 * in ink with a 2px accent underline. Filter chips are the other single-choice
 * row: they filter a list, and carry a square and a count.
 */
export const TAB_LIST = "flex overflow-x-auto border-b border-line [scrollbar-width:thin]";

export function tabClasses(active: boolean) {
  return cx(
    "inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 px-4.5 text-[15px] whitespace-nowrap transition-state focus-ring",
    "focus-visible:-outline-offset-2",
    active ? "text-ink shadow-[inset_0_-2px_0_var(--accent)]" : "text-ink-2 hover:text-ink",
  );
}

/**
 * Re-colors the roles inside a cobalt band (the menu, the footer, the letter):
 * ink becomes on-accent, lines and hovers become on-accent washes, and the
 * focus ring stays visible. Put it on the element with `bg-accent`.
 */
export const ON_ACCENT_SCOPE = cx(
  "bg-accent text-on-accent",
  "[--ink:var(--on-accent)] [--rule:var(--on-accent)] [--focus:var(--on-accent)]",
  "[--ink-2:color-mix(in_srgb,var(--on-accent)_80%,var(--accent))]",
  "[--line:color-mix(in_srgb,var(--on-accent)_32%,var(--accent))]",
  "[--surface-hover:color-mix(in_srgb,var(--on-accent)_14%,var(--accent))]",
  "[--band-fg:var(--on-accent)] [--band-bg:var(--accent)]",
);

/**
 * Inside a cobalt band, on an inner wrapper: accent things (links, the
 * newsletter's button) turn on-accent, and their text turns cobalt.
 */
export const ACCENT_BAND_INNER = "[--accent:var(--band-fg)] [--on-accent:var(--band-bg)] [--accent-wash:var(--surface-hover)]";

/**
 * The same for a dark ink band (areas of work). The band itself takes
 * `bg-ink text-bg`; this goes on its inner wrapper, because a role can't be
 * both the band's background and re-colored on the same element.
 */
export const ON_INK_SCOPE = cx(
  "[--ink:var(--bg)] [--rule:var(--bg)] [--focus:var(--bg)]",
  "[--ink-2:color-mix(in_srgb,var(--bg)_70%,transparent)]",
  "[--line:color-mix(in_srgb,var(--bg)_22%,transparent)]",
  "[--surface-hover:color-mix(in_srgb,var(--bg)_10%,transparent)]",
);
