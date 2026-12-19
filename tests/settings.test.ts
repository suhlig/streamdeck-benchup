import { describe, expect, it } from "vitest";

import { buildActionDocsUrl, DEFAULT_DOCS_URL } from "../src/settings.js";

describe("action docs URLs", () => {
	it("defaults to the actions directory on GitHub Pages", () => {
		expect(DEFAULT_DOCS_URL).toBe("https://suhlig.github.io/streamdeck-benchup/actions/");
	});

	it("opens the action's own page when the base ends with a slash", () => {
		expect(buildActionDocsUrl(DEFAULT_DOCS_URL, "add-joint")).toBe("https://suhlig.github.io/streamdeck-benchup/actions/add-joint.html");
		expect(buildActionDocsUrl("https://example.com/docs/actions/", "check-model")).toBe("https://example.com/docs/actions/check-model.html");
	});

	it("falls back to an anchor for a single-page document", () => {
		expect(buildActionDocsUrl("file:///Users/me/actions.md", "add-joint")).toBe("file:///Users/me/actions.md#add-joint");
		expect(buildActionDocsUrl("https://example.com/actions.html#stale", "flip-joint")).toBe("https://example.com/actions.html#flip-joint");
	});
});
