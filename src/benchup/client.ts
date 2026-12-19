import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import type { BenchUpConfig } from "./config.js";
import { BenchUpError } from "./errors.js";
import type { SceneResult, UndoResult } from "./types.js";

type CliResult = {
	stdout: string;
	stderr: string;
};

type ProcessError = Error & {
	stdout?: unknown;
	stderr?: unknown;
	code?: string | number | null;
	killed?: boolean;
	signal?: string | null;
};

function toText(value: unknown): string {
	if (typeof value === "string") {
		return value;
	}
	if (Buffer.isBuffer(value)) {
		return value.toString("utf8");
	}
	return "";
}

function tryParseJson(text: string): unknown | undefined {
	const trimmed = text.trim();
	if (!trimmed) {
		return undefined;
	}
	try {
		return JSON.parse(trimmed);
	} catch {
		return undefined;
	}
}

function runProcess(file: string, args: string[], options: { env: NodeJS.ProcessEnv; timeout: number; maxBuffer: number }): Promise<CliResult> {
	return new Promise((resolve, reject) => {
		execFile(file, args, options, (error, stdout, stderr) => {
			if (error) {
				const enriched = error as ProcessError;
				enriched.stdout = stdout;
				enriched.stderr = stderr;
				reject(enriched);
				return;
			}
			resolve({ stdout: toText(stdout), stderr: toText(stderr) });
		});
	});
}

function resolveBinary(config: BenchUpConfig): string {
	const configured = config.binaryPath?.trim();
	if (configured) {
		return configured;
	}

	const executable = process.platform === "win32" ? "benchup.exe" : "benchup";
	const candidates = [
		path.join(os.homedir(), ".cargo", "bin", executable),
		path.join("/usr/local/bin", executable),
		path.join("/opt/homebrew/bin", executable),
	];

	for (const candidate of candidates) {
		if (existsSync(candidate)) {
			return candidate;
		}
	}
	return executable;
}

export class BenchUpClient {
	private tail: Promise<unknown> = Promise.resolve();

	constructor(
		readonly config: BenchUpConfig,
		private readonly callTimeoutMs = 20_000,
	) {}

	async callTool<TResult = Record<string, unknown>>(tool: string, args: Record<string, unknown> = {}): Promise<TResult> {
		return this.enqueue(async () => {
			const target = this.config.mode === "live" ? ["--live"] : this.projectTarget();
			const result = await this.runCli(["call", ...target, tool, JSON.stringify(args)], this.callTimeoutMs);
			return this.parseResult<TResult>(result.stdout);
		});
	}

	async undo(redo = false): Promise<UndoResult> {
		return this.enqueue(async () => {
			const command = redo ? "redo" : "undo";
			const target = this.config.mode === "live" ? ["--live"] : this.projectTarget();
			const result = await this.runCli([command, ...target], this.callTimeoutMs);
			return this.parseResult<UndoResult>(result.stdout);
		});
	}


	async getProjectInfo(): Promise<{ name?: string; selectionCount: number }> {
		const scene = await this.callTool<SceneResult>("get_scene", { sections: ["selection"] });
		return {
			name: scene.project?.name ?? scene.document?.name,
			selectionCount: scene.selection?.length ?? 0,
		};
	}

	private enqueue<T>(operation: () => Promise<T>): Promise<T> {
		const result = this.tail.then(operation);
		this.tail = result.then(
			() => undefined,
			() => undefined,
		);
		return result;
	}

	private projectTarget(): string[] {
		const projectPath = this.config.projectPath?.trim();
		if (!projectPath) {
			throw new BenchUpError("No BenchUp project file is configured.", {
				hint: "Set the project path in the Stream Deck property inspector, or switch to live mode.",
			});
		}
		return [projectPath];
	}

	private environment(): NodeJS.ProcessEnv {
		const env = { ...process.env };
		if (this.config.token) {
			env.BENCHUP_AGENT_TOKEN = this.config.token;
		}
		if (this.config.bridgePort) {
			env.BENCHUP_BRIDGE_PORT = this.config.bridgePort;
		}
		return env;
	}

	private async runCli(args: string[], timeout: number): Promise<CliResult> {
		const binary = resolveBinary(this.config);
		try {
			return await runProcess(binary, args, {
				env: this.environment(),
				timeout,
				maxBuffer: 32 * 1024 * 1024,
			});
		} catch (error) {
			throw this.translateError(error, binary);
		}
	}

	private translateError(error: unknown, binary: string): BenchUpError {
		if (error instanceof BenchUpError) {
			return error;
		}

		const failure = error as ProcessError;
		const stdout = toText(failure.stdout);
		const stderr = toText(failure.stderr);
		const parsed = tryParseJson(stdout);
		if (parsed && typeof parsed === "object" && parsed !== null) {
			const record = parsed as Record<string, unknown>;
			if (record.ok === false) {
				const message = typeof record.error === "string" ? record.error : "BenchUp reported an error.";
				const hint = typeof record.hint === "string" ? record.hint : undefined;
				const applied = typeof record.applied === "boolean" ? record.applied : undefined;
				return new BenchUpError(message, { hint, applied });
			}
		}

		if (failure.code === "ENOENT") {
			return new BenchUpError(`Could not find the BenchUp CLI at "${binary}".`, {
				hint: "Set the BenchUp binary path in the Stream Deck property inspector.",
			});
		}
		if (failure.killed || failure.code === "ETIMEDOUT") {
			return new BenchUpError("The BenchUp command timed out.", {
				hint: "Check that BenchUp is responsive and the project is open.",
			});
		}

		const message = (stderr || stdout || failure.message || "BenchUp command failed.").trim();
		return new BenchUpError(message);
	}

	private parseResult<TResult>(stdout: string): TResult {
		const parsed = tryParseJson(stdout);
		if (parsed === undefined) {
			throw new BenchUpError("BenchUp returned an empty response.");
		}
		if (typeof parsed !== "object" || parsed === null) {
			throw new BenchUpError("BenchUp returned an unexpected response.");
		}
		const record = parsed as Record<string, unknown>;
		if (record.ok === false) {
			const message = typeof record.error === "string" ? record.error : "BenchUp reported an error.";
			const hint = typeof record.hint === "string" ? record.hint : undefined;
			const applied = typeof record.applied === "boolean" ? record.applied : undefined;
			throw new BenchUpError(message, { hint, applied });
		}
		return parsed as TResult;
	}
}
