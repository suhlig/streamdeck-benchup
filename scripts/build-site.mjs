import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = path.join(root, "_site");
const actionsSource = "docs/actions.md";
const pluginImagesDirectory = path.join(root, "it.uhlig.benchup.sdPlugin/imgs/actions");
const readmeSource = "README.md";
const adrDirectory = "docs/adr";

const actionPages = [
	{ slug: "undo", title: "Undo", icon: "undo" },
	{ slug: "redo", title: "Redo", icon: "redo" },
	{ slug: "check-model", title: "Check Model", icon: "check" },
	{ slug: "estimate", title: "Estimate", icon: "estimate" },
	{ slug: "bridge-status", title: "Bridge Status", icon: "status" },
	{ slug: "add-joint", title: "Add Joint", icon: "add-joint" },
	{ slug: "flip-joint", title: "Flip Joint", icon: "flip-joint" },
	{ slug: "copy", title: "Copy", icon: "copy" },
	{ slug: "nudge", title: "Nudge", icon: "nudge" },
	{ slug: "distribute", title: "Distribute", icon: "distribute" },
	{ slug: "grain", title: "Grain", icon: "grain" },
	{ slug: "viewport", title: "Viewport", icon: "viewport" },
	{ slug: "material-slot", title: "Material Slot", icon: "material-slot" },
	{ slug: "error-console", title: "Error Console", icon: "error-console" },
];

const actionBySlug = new Map(actionPages.map((entry) => [entry.slug, entry]));

function slugify(text) {
	return text
		.toLowerCase()
		.replace(/['’]/g, "")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

function escapeHtml(value) {
	return String(value)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

function stripHtml(html) {
	return html
		.replace(/<[^>]+>/g, "")
		.replace(/&amp;/g, "&")
		.replace(/&lt;/g, "<")
		.replace(/&gt;/g, ">")
		.replace(/&quot;/g, '"')
		.replace(/&#39;|&apos;/g, "'")
		.replace(/&nbsp;/g, " ")
		.trim();
}

function outputPathFor(sourcePath) {
	if (sourcePath === readmeSource) {
		return "index.html";
	}
	if (sourcePath === actionsSource) {
		return "actions/index.html";
	}
	if (sourcePath.startsWith(`${adrDirectory}/`) && sourcePath.endsWith(".md")) {
		return `adr/${path.posix.basename(sourcePath, ".md")}.html`;
	}
	return undefined;
}

function relativeLink(fromOutputPath, targetOutputPath) {
	const fromDirectory = path.posix.dirname(fromOutputPath);
	return fromDirectory === "." ? targetOutputPath : path.posix.relative(fromDirectory, targetOutputPath);
}

function rewriteHref(href, sourcePath, outputPath) {
	if (!href || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) {
		return href;
	}
	const hashIndex = href.indexOf("#");
	const hash = hashIndex >= 0 ? href.slice(hashIndex) : "";
	const withoutHash = hashIndex >= 0 ? href.slice(0, hashIndex) : href;
	if (!withoutHash) {
		return hash || href;
	}
	const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(sourcePath), withoutHash));
	if (resolved === actionsSource) {
		const anchor = hash.replace(/^#/, "");
		const action = actionBySlug.get(anchor);
		const target = action ? `actions/${action.slug}.html` : "actions/index.html";
		return `${relativeLink(outputPath, target)}${action ? "" : hash}`;
	}
	const target = outputPathFor(resolved);
	if (!target) {
		return href;
	}
	return `${relativeLink(outputPath, target)}${hash}`;
}

function renderMarkdown(markdown, sourcePath, outputPath) {
	const marked = new Marked({
		gfm: true,
		renderer: {
			heading(token) {
				const html = this.parser.parseInline(token.tokens);
				const id = slugify(stripHtml(html));
				return `<h${token.depth} id="${escapeHtml(id)}">${html}<a class="heading-anchor" href="#${escapeHtml(id)}" aria-hidden="true">#</a></h${token.depth}>\n`;
			},
			link(token) {
				const text = this.parser.parseInline(token.tokens);
				const href = rewriteHref(token.href, sourcePath, outputPath);
				const title = token.title ? ` title="${escapeHtml(token.title)}"` : "";
				const external = /^https?:\/\//i.test(href) ? ' rel="noopener"' : "";
				return `<a href="${escapeHtml(href)}"${title}${external}>${text}</a>`;
			},
		},
	});
	return marked.parse(markdown);
}

function splitH2Sections(markdown) {
	const lines = markdown.split(/\r?\n/);
	const sections = [{ heading: undefined, lines: [] }];
	let inFence = false;
	for (const line of lines) {
		if (/^\s*(```|~~~)/.test(line)) {
			inFence = !inFence;
		}
		const headingMatch = !inFence ? line.match(/^##\s+(.+?)\s*$/) : undefined;
		if (headingMatch) {
			sections.push({ heading: headingMatch[1], lines: [line] });
		} else {
			sections[sections.length - 1].lines.push(line);
		}
	}
	return sections.map((section) => ({
		heading: section.heading,
		markdown: section.lines.join("\n").trim(),
	}));
}

function summaryFromSection(markdown, sourcePath, outputPath) {
	const lines = markdown.split(/\r?\n/);
	lines.shift();
	const body = lines.join("\n").trim();
	const firstParagraph = body.split(/\r?\n\s*\r?\n/, 1)[0]?.trim() ?? "";
	const html = renderMarkdown(firstParagraph, sourcePath, outputPath);
	return stripHtml(html).replace(/\s+/g, " ").trim();
}

function relativePrefix(outputPath) {
	return path.posix.dirname(outputPath) === "." ? "" : "../";
}

function layout({ title, section, outputPath, body }) {
	const prefix = relativePrefix(outputPath);
	const navItem = (id, target, label) => {
		const active = section === id ? ' class="active" aria-current="page"' : "";
		return `<a${active} href="${prefix}${target}">${label}</a>`;
	};
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="${prefix}assets/site.css">
</head>
<body>
<header class="site-header">
  <div class="site-header-inner">
    <a class="brand" href="${prefix}index.html">BenchUp Stream Deck</a>
    <nav aria-label="Primary">
      ${navItem("overview", "index.html", "Overview")}
      ${navItem("actions", "actions/index.html", "Actions")}
      ${navItem("adrs", "adr/index.html", "ADRs")}
      <a href="https://github.com/suhlig/streamdeck-benchup" rel="noopener">GitHub</a>
    </nav>
  </div>
</header>
<main class="site-main">
  <article class="prose">
${body}
  </article>
</main>
<footer class="site-footer">
  <div class="site-footer-inner">BenchUp Stream Deck plugin documentation · <a href="https://github.com/suhlig/streamdeck-benchup" rel="noopener">source on GitHub</a></div>
</footer>
</body>
</html>
`;
}

function actionSidebar(currentSlug) {
	const items = actionPages
		.map(({ slug, title }) => {
			const active = slug === currentSlug ? ' class="active" aria-current="page"' : "";
			return `<li><a${active} href="${slug}.html">${escapeHtml(title)}</a></li>`;
		})
		.join("\n        ");
	return `<nav class="toc" aria-label="Actions">
    <p class="toc-title">Actions</p>
    <ul>
        ${items}
    </ul>
  </nav>`;
}

function titleFromMarkdown(markdown, fallback) {
	const match = markdown.match(/^#\s+(.+)$/m);
	return match ? stripHtml(match[1]).trim() : fallback;
}

async function build() {
	await rm(outputDirectory, { recursive: true, force: true });
	await mkdir(path.join(outputDirectory, "actions/keys"), { recursive: true });
	await mkdir(path.join(outputDirectory, "adr"), { recursive: true });
	await mkdir(path.join(outputDirectory, "assets"), { recursive: true });

	await cp(path.join(root, "docs/assets/site.css"), path.join(outputDirectory, "assets/site.css"));
	for (const action of actionPages) {
		await cp(
			path.join(pluginImagesDirectory, action.icon, "key.png"),
			path.join(outputDirectory, "actions/keys", `${action.slug}.png`),
		);
		await cp(
			path.join(pluginImagesDirectory, action.icon, "key@2x.png"),
			path.join(outputDirectory, "actions/keys", `${action.slug}@2x.png`),
		);
	}

	const readme = await readFile(path.join(root, readmeSource), "utf8");
	const indexBody = renderMarkdown(readme, readmeSource, "index.html");
	await writeFile(
		path.join(outputDirectory, "index.html"),
		layout({ title: "BenchUp Stream Deck Plugin", section: "overview", outputPath: "index.html", body: indexBody }),
	);

	const actions = await readFile(path.join(root, actionsSource), "utf8");
	const sections = splitH2Sections(actions);
	const preamble = sections.find((section) => !section.heading)?.markdown ?? "";
	const actionDetails = [];
	const otherBefore = [];
	const otherAfter = [];
	let seenAction = false;

	for (const section of sections) {
		if (!section.heading) {
			continue;
		}
		const slug = slugify(section.heading);
		const action = actionBySlug.get(slug);
		if (action) {
			seenAction = true;
			actionDetails.push({
				slug,
				title: section.heading,
				icon: action.icon,
				markdown: section.markdown,
				summary: summaryFromSection(section.markdown, actionsSource, `actions/${slug}.html`),
			});
		} else if (seenAction) {
			otherAfter.push(section.markdown);
		} else {
			otherBefore.push(section.markdown);
		}
	}

	for (const expected of actionPages) {
		if (!actionDetails.some((action) => action.slug === expected.slug)) {
			throw new Error(`Missing action documentation section for #${expected.slug} in ${actionsSource}`);
		}
	}

	for (const action of actionDetails) {
		const outputPath = `actions/${action.slug}.html`;
		const pageMarkdown = action.markdown.replace(/^##\s+/, "# ");
		const keyImage = `<img class="action-key" src="keys/${action.slug}.png" srcset="keys/${action.slug}@2x.png 2x" width="72" height="72" alt="" aria-hidden="true">`;
		const rendered = renderMarkdown(pageMarkdown, actionsSource, outputPath).replace(/<h1([^>]*)>/, `<h1$1>${keyImage}`);
		const body = `<div class="page-with-toc">
  ${actionSidebar(action.slug)}
  <div class="toc-content">
    <p class="back-link"><a href="index.html">← All actions</a></p>
${rendered}
  </div>
</div>`;
		await writeFile(
			path.join(outputDirectory, outputPath),
			layout({ title: `${action.title} — BenchUp Stream Deck Actions`, section: "actions", outputPath, body }),
		);
	}

	const beforeHtml = renderMarkdown([preamble, ...otherBefore].join("\n\n"), actionsSource, "actions/index.html");
	const afterHtml = renderMarkdown(otherAfter.join("\n\n"), actionsSource, "actions/index.html");
	const directoryItems = actionDetails
		.map((action) => {
			const keyImage = `<img class="action-key action-key-small" src="keys/${action.slug}.png" srcset="keys/${action.slug}@2x.png 2x" width="36" height="36" alt="" aria-hidden="true">`;
			return `  <li>${keyImage}<a href="${action.slug}.html"><strong>${escapeHtml(action.title)}</strong></a><span class="action-summary"> — ${escapeHtml(action.summary)}</span></li>`;
		})
		.join("\n");
	const directoryHtml = `<h2 id="actions">Actions</h2>
<ul class="action-list">
${directoryItems}
</ul>`;
	await writeFile(
		path.join(outputDirectory, "actions/index.html"),
		layout({
			title: "Actions — BenchUp Stream Deck Plugin",
			section: "actions",
			outputPath: "actions/index.html",
			body: `${beforeHtml}\n${directoryHtml}\n${afterHtml}`,
		}),
	);

	const adrFiles = (await readdir(path.join(root, adrDirectory))).filter((name) => name.endsWith(".md")).sort();
	const adrEntries = [];
	for (const file of adrFiles) {
		const sourcePath = `${adrDirectory}/${file}`;
		const outputPath = outputPathFor(sourcePath);
		const markdown = await readFile(path.join(root, sourcePath), "utf8");
		const title = titleFromMarkdown(markdown, file);
		const body = renderMarkdown(markdown, sourcePath, outputPath);
		await writeFile(path.join(outputDirectory, outputPath), layout({ title, section: "adrs", outputPath, body }));
		adrEntries.push({ title, href: path.posix.basename(outputPath) });
	}

	const adrIndexBody = `<h1>Architecture Decision Records</h1>
<p>Design decisions for the BenchUp Stream Deck plugin, kept alongside the code.</p>
<ul class="adr-list">
${adrEntries.map((entry) => `  <li><a href="${escapeHtml(entry.href)}">${escapeHtml(entry.title)}</a></li>`).join("\n")}
</ul>`;
	await writeFile(
		path.join(outputDirectory, "adr/index.html"),
		layout({ title: "ADRs — BenchUp Stream Deck Plugin", section: "adrs", outputPath: "adr/index.html", body: adrIndexBody }),
	);

	console.log(`Built documentation site in ${path.relative(root, outputDirectory)} (${adrEntries.length + actionPages.length + 3} pages)`);
}

await build();
