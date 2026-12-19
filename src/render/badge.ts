export type BadgeSpec = {
	top: string;
	main: string;
	sub?: string;
	accent: string;
	background?: string;
};

function escapeXml(value: string): string {
	return value.replace(/[<>&"']/g, (character) => {
		switch (character) {
			case "<":
				return "&lt;";
			case ">":
				return "&gt;";
			case "&":
				return "&amp;";
			case '"':
				return "&quot;";
			default:
				return "&apos;";
		}
	});
}

function mainFontSize(main: string): number {
	if (main.length <= 3) {
		return 46;
	}
	if (main.length <= 5) {
		return 36;
	}
	if (main.length <= 7) {
		return 28;
	}
	return 22;
}

export function badgeSvg({ top, main, sub, accent, background = "#111827" }: BadgeSpec): string {
	const topText = escapeXml(top.toUpperCase());
	const mainText = escapeXml(main);
	const subText = sub ? escapeXml(sub) : "";
	const mainSize = mainFontSize(main);

	return `<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 144 144">
<rect x="4" y="4" width="136" height="136" rx="24" fill="${background}" stroke="#374151" stroke-width="3"/>
<rect x="0" y="8" width="7" height="128" rx="3.5" fill="${accent}"/>
<text x="78" y="32" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif" font-size="13" font-weight="700" letter-spacing="1.5" fill="#9ca3af">${topText}</text>
<text x="78" y="84" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif" font-size="${mainSize}" font-weight="800" fill="${accent}">${mainText}</text>
<text x="78" y="118" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif" font-size="13" fill="#d1d5db">${subText}</text>
</svg>`;
}

export function badgeImage(spec: BadgeSpec): string {
	const svg = badgeSvg(spec);
	return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}
