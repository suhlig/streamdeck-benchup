import streamDeck from "@elgato/streamdeck";
import { afterEach, describe, expect, it } from "vitest";

import {
	applyPluginLogLevel,
	currentPluginLogLevel,
	initialPluginLogLevel,
	parsePluginLogLevel,
	resolvePluginLogLevel,
} from "../src/log-level.js";

afterEach(() => {
	applyPluginLogLevel("info");
});

describe("plugin log level", () => {
	it("parses supported levels case-insensitively and trims whitespace", () => {
		expect(parsePluginLogLevel("error")).toBe("error");
		expect(parsePluginLogLevel(" WARN ")).toBe("warn");
		expect(parsePluginLogLevel("Debug")).toBe("debug");
		expect(parsePluginLogLevel("trace")).toBeUndefined();
		expect(parsePluginLogLevel("verbose")).toBeUndefined();
		expect(parsePluginLogLevel(3)).toBeUndefined();
	});

	it("falls back to info for unknown or missing values", () => {
		expect(resolvePluginLogLevel("warn")).toBe("warn");
		expect(resolvePluginLogLevel(undefined)).toBe("info");
		expect(resolvePluginLogLevel("nonsense")).toBe("info");
	});

	it("reads BENCHUP_LOG_LEVEL and defaults to info", () => {
		expect(initialPluginLogLevel({ BENCHUP_LOG_LEVEL: "debug" })).toBe("debug");
		expect(initialPluginLogLevel({ BENCHUP_LOG_LEVEL: "TRACE" })).toBe("info");
		expect(initialPluginLogLevel({})).toBe("info");
	});

	it("applies the level to the Stream Deck logger and reports it back", () => {
		expect(applyPluginLogLevel("debug")).toBe("debug");
		expect(streamDeck.logger.level).toBe("debug");
		expect(currentPluginLogLevel()).toBe("debug");

		expect(applyPluginLogLevel("warn")).toBe("warn");
		expect(streamDeck.logger.level).toBe("warn");
		expect(currentPluginLogLevel()).toBe("warn");
	});
});
