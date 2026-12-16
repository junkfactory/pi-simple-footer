import type { ThemeColor } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";
import {
  renderContextDisplay,
  type CompactionSettings,
  type ContextUsage,
  type ThemeLike
} from "./context.js";
import { fmtTokens } from "./format.js";
import type { UsageTotals } from "./stats.js";

/** Everything the footer renders, gathered from the extension context. */
export interface FooterState {
  /** Home-shortened cwd (see shortCwd). */
  cwd: string;
  branch: string | null;
  sessionName: string | undefined;
  model: { provider: string; id: string } | undefined;
  thinkingLevel: string | undefined;
  totals: UsageTotals;
  usage: ContextUsage | undefined;
  compaction: CompactionSettings | undefined;
  statuses: Iterable<string>;
}

/** Theme token for a thinking level; unset/unknown falls back to dim. */
export function thinkingThemeToken(level: string | undefined): ThemeColor {
  switch (level) {
    case "off":
      return "thinkingOff";
    case "minimal":
      return "thinkingMinimal";
    case "low":
      return "thinkingLow";
    case "medium":
      return "thinkingMedium";
    case "high":
      return "thinkingHigh";
    case "xhigh":
      return "thinkingXhigh";
    case "max":
      return "thinkingMax";
    default:
      return "dim";
  }
}

/** Leading line-1 glyph: marks the cwd, colored like the branch. */
const CWD_GLYPH = "\u{F07B}";

/** Leading line-2 glyph: marks the token-usage stats, colored like the separators. */
const USAGE_GLYPH = "π";

/** Renders the footer lines for `width`. */
export function renderFooterLines(
  state: FooterState,
  theme: ThemeLike,
  width: number
): string[] {
  const { input, output, cacheRead, cacheWrite, totalCost } = state.totals;

  // --- Stats, without cost ---
  const stats: string[] = [`↑${fmtTokens(input)}`, `↓${fmtTokens(output)}`];
  if (cacheRead) stats.push(`R${fmtTokens(cacheRead)}`);
  if (cacheWrite) stats.push(`W${fmtTokens(cacheWrite)}`);
  if (cacheRead + input > 0) {
    const pct = ((cacheRead / (cacheRead + input)) * 100).toFixed(1);
    stats.push(`CH${pct}%`);
  }

  // Cost with dynamic color.
  const costColor =
    totalCost >= 5 ? "error" : totalCost >= 1 ? "warning" : "success";
  const costStr = theme.fg(costColor, `$${totalCost.toFixed(3)}`);

  // Context window stays outside the syntaxComment-wrapped stats so its own
  // color survives.
  const modelKey = state.model
    ? `${state.model.provider}/${state.model.id}`
    : undefined;
  const contextDisplay = state.usage
    ? renderContextDisplay(state.usage, state.compaction, modelKey, theme)
    : "";

  // Line 1: cwd • branch • session. The branch renders in the theme's accent
  // color; the session name follows the thinking-effort color of line 2's
  // level label. Omitted segments drop their separator too.
  const segments = [
    theme.fg("accent", CWD_GLYPH) + theme.fg("syntaxComment", `  ${state.cwd}`),
  ];
  if (state.branch) segments.push(theme.fg("accent", state.branch));
  if (state.sessionName) {
    segments.push(theme.fg(thinkingThemeToken(state.thinkingLevel), state.sessionName));
  }
  const line1 = segments.join(theme.fg("syntaxComment", " • "));

  // Line 2, left: usage glyph + stats + context + cost. The glyph shares the
  // mdListBullet color of the separators so it never blends into the stats.
  const line2Left =
    theme.fg("mdListBullet", USAGE_GLYPH) +
    "  " +
    theme.fg("syntaxComment", stats.join(" ")) +
    (contextDisplay ? " " + theme.fg("warning", "|") + " " + contextDisplay : "") +
    theme.fg("mdListBullet", " | ") +
    costStr;

  // Right side: (provider) model (yellow) + thinking (color-coded).
  const providerTag = state.model?.provider
    ? `(${state.model.provider}) `
    : "";
  const modelName = state.model?.id || "?";
  const thinkingLabel = state.thinkingLevel ? ` \u2022 ${state.thinkingLevel}` : "";

  const line2Right =
    theme.fg("dim", providerTag) +
    theme.fg("warning", modelName) +
    theme.fg(thinkingThemeToken(state.thinkingLevel), thinkingLabel);

  // Third line: extension statuses (MCP).
  const statusLine = [...state.statuses].join("  ");

  // Layout
  const spacer = " ".repeat(
    Math.max(1, width - visibleWidth(line2Left) - visibleWidth(line2Right))
  );
  const line2 = truncateToWidth(line2Left + spacer + line2Right, width);

  const lines = [line1, line2];
  if (statusLine) lines.push(theme.fg("dim", statusLine));
  return lines;
}
