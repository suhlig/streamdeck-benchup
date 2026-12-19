import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Marked } from "marked";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = path.join(root, "_site");
const actionsSource = "docs/actions.md";
const readmeSource = "README.md";
const adrDirectory = "docs/adr";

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
		return "actions.html";
	}
	if (sourcePath.startsWith(`${adrDirectory}/`) && sourcePath.endsWith(".md")) {
		return `adr/${path.posix.basename(sourcePath, ".md")}.html`;
	}
	return undefined;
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
	const target = outputPathFor(resolved);
	if (!target) {
		return href;
	}
	const currentDirectory = path.posix.dirname(outputPath);
	const relative = currentDirectory === "." ? target : path.posix.relative(currentDirectory, target);
	return `${relative}${hash}`;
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
      ${navItem("actions", "actions.html", "Actions")}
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

function withToc(html) {
	const headings = [...html.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)].map((match) => ({
		id: match[1],
		text: stripHtml(match[2]),
	}));
	if (headings.length === 0) {
		return html;
	}
	const items = headings
		.map((heading) => `<li><a href="#${escapeHtml(heading.id)}">${escapeHtml(heading.text)}</a></li>`)
		.join("\n        ");
	return `<div class="page-with-toc">
  <nav class="toc" aria-label="On this page">
    <p class="toc-title">On this page</p>
    <ul>
        ${items}
    </ul>
  </nav>
  <div class="toc-content">
${html}
  </div>
</div>`;
}

function titleFromMarkdown(markdown, fallback) {
	const match = markdown.match(/^#\s+(.+)$/m);
	return match ? stripHtml(match[1]).trim() : fallback;
}

async function build() {
	await rm(outputDirectory, { recursive: true, force: true });
	await mkdir(path.join(outputDirectory, "adr"), { recursive: true });
	await mkdir(path.join(outputDirectory, "assets"), { recursive: true });

	await cp(path.join(root, "docs/assets/site.css"), path.join(outputDirectory, "assets/site.css"));

	const readme = await readFile(path.join(root, readmeSource), "utf8");
	const indexBody = renderMarkdown(readme, readmeSource, "index.html");
	await writeFile(
		path.join(outputDirectory, "index.html"),
		layout({ title: "BenchUp Stream Deck Plugin", section: "overview", outputPath: "index.html", body: indexBody }),
	);

	const actions = await readFile(path.join(root, actionsSource), "utf8");
	const actionsBody = renderMarkdown(actions, actionsSource, "actions.html");
	for (const anchor of actionAnchors) {
		if (!actionsBody.includes(`id="${anchor}"`)) {
			throw new Error(`Missing action documentation anchor #${anchor} in ${actionsSource}`);
		}
	}
	await writeFile(
		path.join(outputDirectory, "actions.html"),
		layout({
			title: "Actions — BenchUp Stream Deck Plugin",
			section: "actions",
			outputPath: "actions.html",
			body: withToc(actionsBody),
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

	console.log(`Built documentation site in ${path.relative(root, outputDirectory)} (${adrEntries.length + 3} pages)`);
}

await build();
