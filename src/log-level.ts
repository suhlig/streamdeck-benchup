import streamDeck from "@elgato/streamdeck";

export const PLUGIN_LOG_LEVELS = ["error", "warn", "info", "debug"] as const;

export type PluginLogLevel = (typeof PLUGIN_LOG_LEVELS)[number];

export const DEFAULT_PLUGIN_LOG_LEVEL: PluginLogLevel = "info";

export function parsePluginLogLevel(value: unknown): PluginLogLevel | undefined {
	if (typeof value !== "string") {
		return undefined;
	}
	const normalized = value.trim().toLowerCase();
	return (PLUGIN_LOG_LEVELS as readonly string[]).includes(normalized) ? (normalized as PluginLogLevel) : undefined;
}

export function resolvePluginLogLevel(value: unknown): PluginLogLevel {
	return parsePluginLogLevel(value) ?? DEFAULT_PLUGIN_LOG_LEVEL;
}

export function initialPluginLogLevel(env: NodeJS.ProcessEnv = process.env): PluginLogLevel {
	return resolvePluginLogLevel(env.BENCHUP_LOG_LEVEL);
}

/** The SDK clamps trace up to info unless debug mode raises its minimum, so report trace as debug. */
export function currentPluginLogLevel(): PluginLogLevel {
	const level = streamDeck.logger.level;
	return resolvePluginLogLevel(level === "trace" ? "debug" : level);
}

export function applyPluginLogLevel(level: PluginLogLevel): PluginLogLevel {
	streamDeck.logger.setLevel(level);
	return currentPluginLogLevel();
}
