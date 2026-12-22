# Changelog

## [0.8.1]

- Bump pi deps to 1.11.0


## [0.8.0]

- Render the status line provider tag as provider/model


## [0.7.0]

- Add a folder glyph before the cwd
- Widen the glyph gaps to two spaces so the cwd and the token stats align

## [0.6.1]

- Use π as the token-usage glyph

## [0.6.0]

- Color the session title like the thinking level

## [0.5.0]

- Add usage glyph to the token stats line

## [0.4.0]

- Restructure the footer: line 1 shows `cwd • branch • session`, line 2 shows token stats, context window, cost, and the right-aligned model and thinking level, and line 3 shows the extension statuses
- Render the branch in the theme's accent color and drop its parentheses
- Upgrade pi-ai, pi-coding-agent and pi-tui to 1.8.0

## [0.3.1]

- Upgrade pi-ai, pi-coding-agent and pi-tui to 1.7.0

## [0.3.0]

- Show the jj bookmark and change id in the footer branch slot

## [0.2.0]

- Four-band context window coloring relative to the auto-compaction trigger: muted below 30%, green (`success`) at 30–50%, yellow (`warning`) at 50–80%, red (`error`) at 80%+. Previously the low band shared the footer's muted `syntaxComment` color, so healthy usage blended into the surrounding text.

## [0.1.0]

- Initial release: always-on custom footer mirroring pi's default layout — token totals, cache hit %, cost with threshold colors, context window with auto-compact trigger coloring, cwd/branch/session, model and thinking level, and extension statuses. No toggle command; the footer is installed on every session start (including /new, /resume, /fork, /reload).
- Intentional divergence from `colored-footer.ts`: assistant branch entries without usage data are skipped instead of throwing (`src/stats.ts`). Real pi sessions always carry usage.
