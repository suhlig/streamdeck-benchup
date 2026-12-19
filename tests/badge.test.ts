import { describe, expect, it } from "vitest";

import { badgeImage, badgeSvg } from "../src/render/badge.js";

describe("badge rendering", () => {
	it("escapes XML characters in badge text", () => {
		const svg = badgeSvg({ top: "Check", main: "A&B", sub: "<none>", accent: "#22c55e" });
		expect(svg).toContain("A&amp;B");
		expect(svg).toContain("&lt;none&gt;");
		expect(svg).not.toContain("A&B");
	});

	it("returns a base64 SVG data URI", () => {
		const image = badgeImage({ top: "BenchUp", main: "OK", sub: "1 board", accent: "#22c55e" });
		const prefix = "data:image/svg+xml;base64,";
		expect(image.startsWith(prefix)).toBe(true);
		const decoded = Buffer.from(image.slice(prefix.length), "base64").toString("utf8");
		expect(decoded).toContain("<svg");
		expect(decoded).toContain("OK");
	});
});
