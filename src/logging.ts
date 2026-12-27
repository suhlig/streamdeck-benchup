import { spawn } from "node:child_process";
import { open, readdir, stat } from "node:fs/promises";
import path from "node:path";

export const LOG_TAIL_LINES = 40;
export const LOG_TAIL_BYTES = 64 * 1024;

const PLUGIN_LOG_FILE = /^it\.uhlig\.benchup(?:\.(\d+))?\.log$/;

export type LogCommand = "logTail" | "openLog" | "revealLog";

export type LaunchSpec = {
	command: string;
	args: string[];
};

export type LogTail = {
	text: string;
	truncated: boolean;
	updatedAt: string;
};

export type LogTailPayload = {
	command: "logTail";
	ok: boolean;
	found: boolean;
	directory: string;
	path?: string;
	text?: string;
	truncated?: boolean;
	updatedAt?: string;
	error?: string;
};

export type LogActionPayload = {
	command: "openLog" | "revealLog";
	ok: boolean;
	found: boolean;
	directory: string;
	path?: string;
	error?: string;
};

export type LogPayload = LogTailPayload | LogActionPayload;

export type LogHandlerOptions = {
	directory?: string;
	platform?: NodeJS.Platform;
	launch?: (spec: LaunchSpec) => Promise<void>;
};

export function pluginLogDirectory(): string {
	return path.join(process.cwd(), "logs");
}

export function parseLogCommand(payload: unknown): LogCommand | undefined {
	if (payload === null || typeof payload !== "object") {
		return undefined;
	}
	const command = (payload as { command?: unknown }).command;
	return command === "logTail" || command === "openLog" || command === "revealLog" ? command : undefined;
}

export async function latestLogFile(directory: string): Promise<string | undefined> {
	let entries;
	try {
		entries = await readdir(directory, { withFileTypes: true });
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") {
			return undefined;
		}
		throw error;
	}
	const candidates = await Promise.all(
		entries
			.filter((entry) => entry.isFile() && PLUGIN_LOG_FILE.test(entry.name))
			.map(async (entry) => {
				const filePath = path.join(directory, entry.name);
				try {
					const info = await stat(filePath);
					const match = entry.name.match(PLUGIN_LOG_FILE);
					return {
						filePath,
						mtimeMs: info.mtimeMs,
						index: match?.[1] === undefined ? 0 : Number(match[1]),
					};
				} catch {
					return undefined;
				}
			}),
	);
	return candidates
		.filter((candidate): candidate is NonNullable<typeof candidate> => candidate !== undefined)
		.sort((a, b) => b.mtimeMs - a.mtimeMs || a.index - b.index)[0]?.filePath;
}

export async function readLogTail(
	filePath: string,
	options: { maxLines?: number; maxBytes?: number } = {},
): Promise<LogTail> {
	const maxLines = Math.max(1, options.maxLines ?? LOG_TAIL_LINES);
	const maxBytes = Math.max(1, options.maxBytes ?? LOG_TAIL_BYTES);
	const handle = await open(filePath, "r");
	try {
		const info = await handle.stat();
		const start = Math.max(0, info.size - maxBytes);
		const windowStart = start > 0 ? start - 1 : 0;
		const length = info.size - windowStart;
		const buffer = Buffer.alloc(length);
		let offset = 0;
		while (offset < length) {
			const { bytesRead } = await handle.read(buffer, offset, length - offset, windowStart + offset);
			if (bytesRead === 0) {
				break;
			}
			offset += bytesRead;
		}
		let text = buffer.subarray(0, offset).toString("utf8");
		let truncated = start > 0;
		if (start > 0) {
			const newline = text.indexOf("\n");
			if (newline >= 0) {
				text = text.slice(newline + 1);
			}
		}
		const allLines = text.split(/\r?\n/);
		if (allLines.length > 0 && allLines[allLines.length - 1] === "") {
			allLines.pop();
		}
		const lines = allLines.slice(-maxLines);
		if (lines.length < allLines.length) {
			truncated = true;
		}
		return {
			text: lines.join("\n"),
			truncated,
			updatedAt: info.mtime.toISOString(),
		};
	} finally {
		await handle.close();
	}
}

export function openLogCommand(filePath: string, platform: NodeJS.Platform = process.platform): LaunchSpec {
	if (platform === "darwin") {
		return { command: "open", args: ["-t", filePath] };
	}
	if (platform === "win32") {
		return { command: "notepad.exe", args: [filePath] };
	}
	return { command: "xdg-open", args: [filePath] };
}

export function revealLogCommand(filePath: string, platform: NodeJS.Platform = process.platform): LaunchSpec {
	if (platform === "darwin") {
		return { command: "open", args: ["-R", filePath] };
	}
	if (platform === "win32") {
		return { command: "explorer.exe", args: ["/select,", filePath] };
	}
	return { command: "xdg-open", args: [path.dirname(filePath)] };
}

export function revealDirectoryCommand(directory: string, platform: NodeJS.Platform = process.platform): LaunchSpec {
	if (platform === "darwin") {
		return { command: "open", args: [directory] };
	}
	if (platform === "win32") {
		return { command: "explorer.exe", args: [directory] };
	}
	return { command: "xdg-open", args: [directory] };
}

export async function handleLogCommand(command: LogCommand, options: LogHandlerOptions = {}): Promise<LogPayload> {
	const directory = options.directory ?? pluginLogDirectory();
	const platform = options.platform ?? process.platform;
	const launch = options.launch ?? launchDetached;

	if (command === "logTail") {
		try {
			const filePath = await latestLogFile(directory);
			if (!filePath) {
				return { command, ok: true, found: false, directory };
			}
			const tail = await readLogTail(filePath);
			return {
				command,
				ok: true,
				found: true,
				directory,
				path: filePath,
				text: tail.text,
				truncated: tail.truncated,
				updatedAt: tail.updatedAt,
			};
		} catch (error) {
			return {
				command,
				ok: false,
				found: false,
				directory,
				error: `Could not read the plugin log: ${String(error)}`,
			};
		}
	}

	try {
		const filePath = await latestLogFile(directory);
		const spec =
			command === "openLog"
				? filePath === undefined
					? undefined
					: openLogCommand(filePath, platform)
				: filePath === undefined
					? revealDirectoryCommand(directory, platform)
					: revealLogCommand(filePath, platform);
		if (!spec) {
			return { command, ok: false, found: false, directory, error: "No plugin log file yet." };
		}
		await launch(spec);
		return filePath === undefined
			? { command, ok: true, found: false, directory }
			: { command, ok: true, found: true, directory, path: filePath };
	} catch (error) {
		return {
			command,
			ok: false,
			found: false,
			directory,
			error: `Could not open the plugin log: ${String(error)}`,
		};
	}
}

function launchDetached(spec: LaunchSpec): Promise<void> {
	return new Promise((resolve, reject) => {
		const child = spawn(spec.command, spec.args, {
			detached: true,
			stdio: "ignore",
			windowsHide: true,
		});
		child.once("error", reject);
		child.once("spawn", () => {
			child.unref();
			resolve();
		});
	});
}
