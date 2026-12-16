import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ThemeColor } from "@earendil-works/pi-coding-agent";
import { stripTerminalSequences, visibleWidth } from "@earendil-works/pi-tui";
import { renderFooterLines, thinkingThemeToken, type FooterState } from "../src/render.js";
import { callsWithColor, fakeTheme } from "./fakes.js";

function state(overrides: Partial<FooterState> = {}): FooterState {
	return {
		cwd: "~/x",
		branch: "main",
		sessionName: undefined,
		model: { provider: "anthropic", id: "claude" },
		thinkingLevel: "high",
		totals: { input: 1500, output: 1000, cacheRead: 0, cacheWrite: 0, totalCost: 0 },
		usage: undefined,
		compaction: undefined,
		statuses: [],
		...overrides,
	};
}

function render(overrides: Partial<FooterState> = {}, width = 120) {
	const { theme, calls } = fakeTheme();
	const lines = renderFooterLines(state(overrides), theme, width);
	return { lines, calls, text: lines.map(stripTerminalSequences) };
}

describe("renderFooterLines", () => {
	it("pads the stats line to the full width", () => {
		const { lines, text } = render({}, 120);

		assert.equal(lines.length, 2);
		assert.equal(visibleWidth(lines[1]), 120);
		// left ends with the cost, right starts with the provider tag.
		const left = "π  ↑1.5k ↓1.0k CH0.0% | $0.000";
		const right = "(anthropic) claude • high";
		assert.equal(
			text[1],
			left + " ".repeat(120 - left.length - right.length) + right,
			text[1],
		);
	});

	it("prefixes the stats with the usage glyph in the separator color", () => {
		const { calls, text } = render({});

		// The glyph comes first; the trailing " | " separator is the second call.
		assert.deepEqual(callsWithColor(calls, "mdListBullet"), ["π", " | "]);
		assert.ok(text[1].startsWith("π  ↑1.5k ↓1.0k"), text[1]);
	});

	it("truncates to the width when the content does not fit", () => {
		const { lines } = render({}, 30);

		assert.equal(lines.length, 2);
		assert.ok(visibleWidth(lines[1]) <= 30, `${visibleWidth(lines[1])} > 30`);
	});

	it("colors the cost by threshold", () => {
		const at = (totalCost: number) => render({ totals: { ...state().totals, totalCost } }).calls;
		const costCall = (totalCost: number) =>
			at(totalCost).filter((call) => call.text.startsWith("$")).at(-1);

		assert.deepEqual(costCall(0), { color: "success", text: "$0.000" });
		assert.deepEqual(costCall(0.999), { color: "success", text: "$0.999" });
		assert.deepEqual(costCall(1), { color: "warning", text: "$1.000" });
		assert.deepEqual(costCall(5), { color: "error", text: "$5.000" });
	});

	it("adds the third line only when statuses exist", () => {
		assert.equal(render({ statuses: [] }).lines.length, 2);
		assert.equal(render({ statuses: new Map<string, string>().values() }).lines.length, 2);

		const { lines, calls } = render({ statuses: ["mcp: on", "x"] });
		assert.equal(lines.length, 3);
		assert.deepEqual(callsWithColor(calls, "dim"), ["(anthropic) ", "mcp: on  x"]);
		assert.equal(stripTerminalSequences(lines[2]), "mcp: on  x");
	});

	it("omits the branch and cache segments when absent", () => {
		const { text, calls } = render({
			branch: null,
			model: undefined,
			totals: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalCost: 0 },
		});

		// No branch and no session name: line 1 is just the glyph + cwd, no separators.
		assert.equal(stripTerminalSequences(text[0]), "\u{F07B}  ~/x");
		assert.deepEqual(callsWithColor(calls, "warning"), ["?"]);
		assert.ok(!text[1].includes("R"), text[1]);
		assert.ok(!text[1].includes("W"), text[1]);
		assert.ok(!text[1].includes("CH"), text[1]);
	});

	it("renders the branch in accent between the cwd and the session", () => {
		const { calls, text } = render({ branch: "main" });

		assert.deepEqual(callsWithColor(calls, "accent"), ["\u{F07B}", "main"]);
		assert.equal(stripTerminalSequences(text[0]), "\u{F07B}  ~/x • main");
	});

	it("colors the folder glyph like the branch and keeps the cwd muted", () => {
		const { calls } = render();

		assert.ok(callsWithColor(calls, "accent").includes("\u{F07B}"));
		assert.ok(callsWithColor(calls, "syntaxComment").includes("  ~/x"));
	});

	it("renders the session name as a third segment of line 1", () => {
		const { text } = render({ sessionName: "work" });

		assert.equal(stripTerminalSequences(text[0]), "\u{F07B}  ~/x • main • work");
	});

	it("colors the session name like the thinking level", () => {
		const { calls } = render({ sessionName: "work" });

		assert.ok(callsWithColor(calls, "thinkingHigh").includes("work"));
		assert.ok(!callsWithColor(calls, "syntaxComment").includes("work"));
	});

	it("falls back to dim for the session name without a thinking level", () => {
		const { calls } = render({ sessionName: "work", thinkingLevel: undefined });

		assert.ok(callsWithColor(calls, "dim").includes("work"));
	});

	it("renders '?' when the context percent is unknown but tokens are not", () => {
		const { calls } = render({
			usage: { contextWindow: 100_000, tokens: 1000, percent: null },
			compaction: { reserveTokens: 20_000 },
		});

		assert.ok(callsWithColor(calls, "syntaxComment").includes("?/100.0k ↻"));
	});

	it("wires the context segment through with its own color", () => {
		const { calls, text } = render(
			{
				model: { provider: "p", id: "m" },
				usage: { contextWindow: 100_000, tokens: 40_000, percent: 25 },
				compaction: { enabled: true, reserveTokens: 20_000 },
			},
			200,
		);

		// trigger = 100_000 - 20_000 = 80_000; 40_000 / 80_000 = 0.5 => warning.
		assert.ok(callsWithColor(calls, "warning").includes("25.0%/100.0k ↻"));
		assert.ok(text[1].includes(" | 25.0%/100.0k ↻ | "), text[1]);
	});

	it("includes cache stats when present", () => {
		const { text } = render({
			totals: { input: 1500, output: 1000, cacheRead: 2000, cacheWrite: 300, totalCost: 0 },
		});

		assert.ok(text[1].includes("↑1.5k ↓1.0k R2.0k W300 CH57.1%"), text[1]);
	});

	it("renders the thinking label with its level token", () => {
		const levels: Array<[string | undefined, ThemeColor, string]> = [
			["off", "thinkingOff", " • off"],
			["low", "thinkingLow", " • low"],
			["xhigh", "thinkingXhigh", " • xhigh"],
			[undefined, "dim", ""],
			["unexpected", "dim", " • unexpected"],
		];
		for (const [level, token, label] of levels) {
			assert.equal(thinkingThemeToken(level), token);
			const { calls } = render({ thinkingLevel: level });
			assert.deepEqual(callsWithColor(calls, token).at(-1), label);
		}
	});
});
