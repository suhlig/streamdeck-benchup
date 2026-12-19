import streamDeck from "@elgato/streamdeck";

import { BenchUpClient } from "./benchup/client.js";
import { resolveConfig, type BenchUpConfig, type StoredSettings } from "./benchup/config.js";
import { readBenchUpToken } from "./benchup/token.js";

export async function getBenchUp(): Promise<{ client: BenchUpClient; config: BenchUpConfig }> {
	let stored: StoredSettings = {};
	try {
		const raw = await streamDeck.settings.getGlobalSettings<StoredSettings>();
		if (raw && typeof raw === "object") {
			stored = raw;
		}
	} catch (error) {
		streamDeck.logger.warn(`BenchUp: could not read global settings: ${String(error)}`);
	}

	let config = resolveConfig(stored);
	if (config.mode === "live" && !config.token) {
		const token = await readBenchUpToken();
		if (token) {
			config = { ...config, token };
		}
	}
	return { client: new BenchUpClient(config), config };
}
