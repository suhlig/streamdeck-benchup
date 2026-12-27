import { mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
	handleLogCommand,
	latestLogFile,
	openLogCommand,
	parseLogCommand,
	readLogTail,
	revealDirectoryCommand,
	revealLogCommand,
	type LaunchSpec,
} from "../src/logging.js";

const directories: string[] = [];

async function tempDirectory(): Promise<string> {
	const directory = await mkdtemp(path.join(os.tmpdir(), "benchup-log-"));
	directories.push(directory);
	return directory;
}

async function writeLog(directory: string, name: string, content: string, modified?: Date): Promise<string> {
	const file = path.join(directory, name);
	await writeFile(file, content, "utf8");
	if (modified) {
		await utimes(file, modified, modified);
	}
	return file;
}

describe("latest plugin log", () => {
	afterEach(async () => {
		await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
	});

	it("picks the newest matching log by modification time", async () => {
		const directory = await tempDirectory();
		const older = await writeLog(directory, "it.uhlig.benchup.1.log", "older\n", new Date("2026-01-01T10:00:00Z"));
		const newest = await writeLog(directory, "it.uhlig.benchup.0.log", "newest\n", new Date("2026-01-01T11:00:00Z"));
		await writeLog(directory, "other.log", "ignored\n", new Date("2026-01-01T12:00:00Z"));

		expect(await latestLogFile(directory)).toBe(newest);
		expect(await latestLogFile(directory)).not.toBe(older);
	});

	it("prefers the lower rotation index when modification times match", async () => {
		const directory = await tempDirectory();
		const modified = new Date("2026-01-01T10:00:00Z");
		await writeLog(directory, "it.uhlig.benchup.1.log", "older\n", modified);
		const newest = await writeLog(directory, "it.uhlig.benchup.0.log", "newest\n", modified);

		expect(await latestLogFile(directory)).toBe(newest);
	});

	it("returns undefined when the directory or a matching log is missing", async () => {
		const directory = await tempDirectory();
		expect(await latestLogFile(directory)).toBeUndefined();
		expect(await latestLogFile(path.join(directory, "missing"))).toBeUndefined();
	});
});

describe("log tail", () => {
	afterEach(async () => {
		await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
	});

	it("returns the last lines and marks the result as truncated", async () => {
		const directory = await tempDirectory();
		const lines = Array.from({ length: 100 }, (_, index) => `line ${index}`);
		const file = await writeLog(directory, "it.uhlig.benchup.0.log", `${lines.join("\n")}\n`);

		const tail = await readLogTail(file);

		const returned = tail.text.split("\n");
		expect(returned).toHaveLength(40);
		expect(returned[0]).toBe("line 60");
		expect(returned[returned.length - 1]).toBe("line 99");
		expect(tail.truncated).toBe(true);
		expect(Number.isNaN(Date.parse(tail.updatedAt))).toBe(false);
	});

	it("keeps a short log intact", async () => {
		const directory = await tempDirectory();
		const file = await writeLog(directory, "it.uhlig.benchup.0.log", "one\ntwo\n");

		expect(await readLogTail(file)).toMatchObject({ text: "one\ntwo", truncated: false });
	});

	it("drops a partial first line when reading only the tail bytes", async () => {
		const directory = await tempDirectory();
		const file = await writeLog(directory, "it.uhlig.benchup.0.log", "aaaa\nbbbb\ncccc\n");

		const tail = await readLogTail(file, { maxBytes: 9 });

		expect(tail.text).toBe("cccc");
		expect(tail.truncated).toBe(true);
	});

	it("handles an empty log", async () => {
		const directory = await tempDirectory();
		const file = await writeLog(directory, "it.uhlig.benchup.0.log", "");

		expect(await readLogTail(file)).toMatchObject({ text: "", truncated: false });
	});
});

describe("property inspector log commands", () => {
	afterEach(async () => {
		await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
	});

	it("recognizes only supported log commands", () => {
		expect(parseLogCommand({ command: "logTail" })).toBe("logTail");
		expect(parseLogCommand({ command: "openLog" })).toBe("openLog");
		expect(parseLogCommand({ command: "revealLog" })).toBe("revealLog");
		expect(parseLogCommand({ command: "other" })).toBeUndefined();
		expect(parseLogCommand("logTail")).toBeUndefined();
		expect(parseLogCommand(null)).toBeUndefined();
	});

	it("builds platform opener commands", () => {
		expect(openLogCommand("/tmp/plugin.log", "darwin")).toEqual({ command: "open", args: ["-t", "/tmp/plugin.log"] });
		expect(openLogCommand("C:\\plugin.log", "win32")).toEqual({ command: "notepad.exe", args: ["C:\\plugin.log"] });
		expect(revealLogCommand("/tmp/plugin.log", "darwin")).toEqual({ command: "open", args: ["-R", "/tmp/plugin.log"] });
		expect(revealLogCommand("C:\\plugin.log", "win32")).toEqual({ command: "explorer.exe", args: ["/select,", "C:\\plugin.log"] });
		expect(revealDirectoryCommand("/tmp/logs", "darwin")).toEqual({ command: "open", args: ["/tmp/logs"] });
		expect(revealDirectoryCommand("C:\\logs", "win32")).toEqual({ command: "explorer.exe", args: ["C:\\logs"] });
	});

	it("answers logTail with the path, text, and update time", async () => {
		const directory = await tempDirectory();
		const file = await writeLog(directory, "it.uhlig.benchup.0.log", "first\nsecond\n");

		const payload = await handleLogCommand("logTail", { directory });

		expect(payload).toMatchObject({
			command: "logTail",
			ok: true,
			found: true,
			directory,
			path: file,
			text: "first\nsecond",
			truncated: false,
		});
	});

	it("reports when no log exists yet", async () => {
		const directory = await tempDirectory();

		expect(await handleLogCommand("logTail", { directory })).toEqual({
			command: "logTail",
			ok: true,
			found: false,
			directory,
		});
		const opened = await handleLogCommand("openLog", { directory, platform: "darwin" });
		expect(opened).toMatchObject({ command: "openLog", ok: false, found: false });
	});

	it("opens and reveals the newest log through the platform opener", async () => {
		const directory = await tempDirectory();
		const file = await writeLog(directory, "it.uhlig.benchup.0.log", "entry\n");
		const launches: LaunchSpec[] = [];
		const launch = async (spec: LaunchSpec) => {
			launches.push(spec);
		};

		const opened = await handleLogCommand("openLog", { directory, platform: "darwin", launch });
		const revealed = await handleLogCommand("revealLog", { directory, platform: "win32", launch });

		expect(launches).toEqual([
			{ command: "open", args: ["-t", file] },
			{ command: "explorer.exe", args: ["/select,", file] },
		]);
		expect(opened).toMatchObject({ command: "openLog", ok: true, found: true, path: file });
		expect(revealed).toMatchObject({ command: "revealLog", ok: true, found: true, path: file });
	});

	it("reveals the log folder when no log file exists yet", async () => {
		const directory = await tempDirectory();
		const launches: LaunchSpec[] = [];

		const payload = await handleLogCommand("revealLog", {
			directory,
			platform: "darwin",
			launch: async (spec) => {
				launches.push(spec);
			},
		});

		expect(launches).toEqual([{ command: "open", args: [directory] }]);
		expect(payload).toMatchObject({ command: "revealLog", ok: true, found: false });
	});

	it("reports opener failures to the property inspector", async () => {
		const directory = await tempDirectory();
		await writeLog(directory, "it.uhlig.benchup.0.log", "entry\n");

		const payload = await handleLogCommand("openLog", {
			directory,
			platform: "darwin",
			launch: async () => {
				throw new Error("no opener");
			},
		});

		expect(payload).toMatchObject({ command: "openLog", ok: false, found: false });
		expect(payload.error).toContain("no opener");
	});
});
