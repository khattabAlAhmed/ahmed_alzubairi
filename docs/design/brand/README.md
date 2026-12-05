# Brand: logo and icons

The logo is a calm fedora, his everyday hat, drawn from the same rules as "The record": ink crown and brim, one band in the accent. Beside it, his name in Alexandria 600 over a 1px rule and the fields line from `messages/` (`Header.fields`).

| File | Use |
| --- | --- |
| `logo-ar-light.svg`, `logo-ar-dark.svg` | Arabic lockup, mark on the start (right) side. Print, social, documents. |
| `logo-en-light.svg`, `logo-en-dark.svg` | English lockup, mark on the start (left) side |
| `mark-light.svg`, `mark-dark.svg` | The mark alone |
| `favicon.svg`, `icon-512.png` | App icon: white hat on the accent square. `apps/web/app/icon.svg` and `apple-icon.png` are copies. |

Text in the lockups is converted to outlines, so they need no font. On the site, `SiteLogo` draws the mark inline (`LogoMark`), so it follows the theme, and keeps the name as live text.

Colors are the tokens in `DESIGN.md`: ink `#1A1C1E` / `#E6E8E9`, ink-2 `#50555A` / `#9DA3A7`, accent `#0E5C61` / `#74C7C7`.
