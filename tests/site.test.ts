import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { beforeAll, describe, expect, it } from "vitest";

const root = process.cwd();
const site = path.join(root, "_site");

const actionPages = [
	"undo",
	"redo",
	"check-model",
	"estimate",
	"bridge-status",
	"add-joint",
	"flip-joint",
	"copy",
	"nudge",
	"distribute",
	"grain",
	"viewport",
	"material-slot",
	"error-console",
];

describe("documentation site", () => {
	beforeAll(() => {
		execFileSync(process.execPath, ["scripts/build-site.mjs"], { cwd: root, stdio: "pipe" });
	});

	it("publishes the general guide and links to the actions overview", () => {
		const index = readFileSync(path.join(site, "index.html"), "utf8");
		expect(index).toContain("Through a furniture maker&#39;s eyes");
		expect(index).toContain('href="actions/index.html#through-a-furniture-makers-eyes"');
		expect(index).toContain('href="adr/index.html"');
	});

	it("publishes an actions overview listing every action page", () => {
		const overview = readFileSync(path.join(site, "actions/index.html"), "utf8");
		for (const slug of actionPages) {
			expect(overview).toContain(`href="${slug}.html"`);
		}
		expect(overview).toContain('id="through-a-furniture-makers-eyes"');
		expect(overview).toContain('href="../assets/site.css"');
	});

	it("publishes every action on its own page", () => {
		for (const slug of actionPages) {
			const file = path.join(site, `actions/${slug}.html`);
			expect(existsSync(file)).toBe(true);
			const html = readFileSync(file, "utf8");
			expect(html).toContain(`id="${slug}"`);
			expect(html).toContain('href="index.html"');
			expect(html).toContain('href="../assets/site.css"');
			expect(html).toContain(`src="keys/${slug}.png"`);
			expect(html).toContain(`srcset="keys/${slug}@2x.png 2x"`);
			expect(html).toContain('class="action-key"');
			expect(existsSync(path.join(site, `actions/keys/${slug}.png`))).toBe(true);
			expect(existsSync(path.join(site, `actions/keys/${slug}@2x.png`))).toBe(true);
		}
		const overview = readFileSync(path.join(site, "actions/index.html"), "utf8");
		expect(overview).toContain('src="keys/grain.png"');
	});

	it("publishes the ADRs and their index", () => {
		expect(existsSync(path.join(site, "adr/index.html"))).toBe(true);
		const adr = readFileSync(path.join(site, "adr/0004-short-and-long-press-docs.html"), "utf8");
		expect(adr).toContain('href="../assets/site.css"');
		expect(adr).toContain('href="../index.html"');
	});
});
