import streamDeck from "@elgato/streamdeck";

import { BenchUpClient } from "./benchup/client.js";
import { resolveConfig, type BenchUpConfig, type StoredSettings } from "./benchup/config.js";
import { readBenchUpToken } from "./benchup/token.js";

export const DEFAULT_DOCS_URL = "https://suhlig.github.io/streamdeck-benchup/actions/";

export async function readStoredSettings(): Promise<StoredSettings> {
	try {
		const raw = await streamDeck.settings.getGlobalSettings<StoredSettings>();
		if (raw && typeof raw === "object") {
			return raw;
		}
	} catch (error) {
		streamDeck.logger.warn(`BenchUp: could not read global settings: ${String(error)}`);
	}
	return {};
}

export async function getBenchUp(): Promise<{ client: BenchUpClient; config: BenchUpConfig; stored: StoredSettings }> {
	const stored = await readStoredSettings();
	let config = resolveConfig(stored);
	if (config.mode === "live" && !config.token) {
		const token = await readBenchUpToken();
		if (token) {
			config = { ...config, token };
		}
	}
	return { client: new BenchUpClient(config), config, stored };
}

export function buildActionDocsUrl(base: string, action: string): string {
	const trimmedBase = base.trim();
	const slug = action.trim().replace(/^#/, "");
	if (!slug) {
		return trimmedBase;
	}
	if (trimmedBase.endsWith("/")) {
		return `${trimmedBase}${slug}.html`;
	}
	const withoutFragment = trimmedBase.replace(/#.*$/, "");
	return `${withoutFragment}#${slug}`;
}

export async function actionDocsUrl(action: string): Promise<string> {
	const stored = await readStoredSettings();
	const base = typeof stored.docsUrl === "string" && stored.docsUrl.trim().length > 0 ? stored.docsUrl.trim() : DEFAULT_DOCS_URL;
	return buildActionDocsUrl(base, action);
}
