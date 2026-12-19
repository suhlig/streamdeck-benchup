import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

const root = process.cwd();
const site = path.join(root, "_site");

const actionAnchors = [
	"undo",
	"redo",
	"check-model",
	"cut-list",
	"estimate",
	"bridge-status",
	"add-joint",
	"flip-joint",
	"copy",
	"nudge",
	"distribute",
	"grain",
	"material",
];

describe("documentation site", () => {
	beforeAll(() => {
		execFileSync(process.execPath, ["scripts/build-site.mjs"], { cwd: root, stdio: "pipe" });
	});

	it("publishes the general guide and links to the action page", () => {
		const index = readFileSync(path.join(site, "index.html"), "utf8");
		expect(index).toContain("Through a furniture maker&#39;s eyes");
		expect(index).toContain('href="actions.html#through-a-furniture-makers-eyes"');
		expect(index).toContain('href="adr/index.html"');
	});

	it("publishes every action anchor used by long-press documentation", () => {
		const actions = readFileSync(path.join(site, "actions.html"), "utf8");
		for (const anchor of actionAnchors) {
			expect(actions).toContain(`id="${anchor}"`);
		}
		expect(actions).toContain('href="assets/site.css"');
	});

	it("publishes the ADRs and their index", () => {
		expect(existsSync(path.join(site, "adr/index.html"))).toBe(true);
		const adr = readFileSync(path.join(site, "adr/0004-short-and-long-press-docs.html"), "utf8");
		expect(adr).toContain('href="../assets/site.css"');
		expect(adr).toContain('href="../index.html"');
	});
});
