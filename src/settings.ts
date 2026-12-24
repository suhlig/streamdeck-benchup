import streamDeck from "@elgato/streamdeck";

import { BenchUpClient } from "./benchup/client.js";
import { resolveConfig, type BenchUpConfig, type StoredSettings } from "./benchup/config.js";
import { readBenchUpToken } from "./benchup/token.js";
import type { PluginLogLevel } from "./log-level.js";

export const DEFAULT_DOCS_URL = "https://suhlig.github.io/streamdeck-benchup/actions/";

async function tryReadStoredSettings(): Promise<StoredSettings | undefined> {
	try {
		const raw = await streamDeck.settings.getGlobalSettings<StoredSettings>();
		if (raw && typeof raw === "object") {
			return raw;
		}
	} catch (error) {
		streamDeck.logger.warn(`BenchUp: could not read global settings: ${String(error)}`);
	}
	return undefined;
}

export async function readStoredSettings(): Promise<StoredSettings> {
	return (await tryReadStoredSettings()) ?? {};
}

export async function saveStoredLogLevel(level: PluginLogLevel): Promise<void> {
	const stored = await tryReadStoredSettings();
	if (!stored || stored.logLevel === level) {
		return;
	}
	await streamDeck.settings.setGlobalSettings({ ...stored, logLevel: level });
}

export async function getBenchUp(): Promise<{ client: BenchUpClient; config: BenchUpConfig; stored: StoredSettings }> {
	const stored = await readStoredSettings();
	let config = resolveConfig(stored);
	if (config.mode === "live" && !config.token) {
		const token = await readBenchUpToken();
		if (token) {
			streamDeck.logger.debug("BenchUp: read the pairing token from BenchUp's local token file");
			config = { ...config, token };
		} else {
			streamDeck.logger.debug("BenchUp: no pairing token configured or found");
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
