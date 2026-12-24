import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import streamDeck from "@elgato/streamdeck";

import type { BenchUpConfig } from "./config.js";
import { BenchUpError, describeError } from "./errors.js";
import type { BatchCall, BatchResult, SceneResult, UndoResult } from "./types.js";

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

type ProcessOptions = {
	env: NodeJS.ProcessEnv;
	timeout: number;
	maxBuffer: number;
	input?: string;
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

function runProcess(file: string, args: string[], options: ProcessOptions): Promise<CliResult> {
	return new Promise((resolve, reject) => {
		const child = spawn(file, args, {
			env: options.env,
			stdio: ["pipe", "pipe", "pipe"],
		});

		let stdout = "";
		let stderr = "";
		let settled = false;
		let timedOut = false;
		let overflow = false;

		const timer = setTimeout(() => {
			timedOut = true;
			child.kill("SIGKILL");
		}, options.timeout);
		timer.unref?.();

		const finish = (action: () => void): void => {
			if (settled) {
				return;
			}
			settled = true;
			clearTimeout(timer);
			action();
		};

		const collect = (chunk: Buffer, target: "stdout" | "stderr"): void => {
			const text = chunk.toString("utf8");
			if (target === "stdout") {
				stdout += text;
			} else {
				stderr += text;
			}
			if (Buffer.byteLength(stdout) + Buffer.byteLength(stderr) > options.maxBuffer) {
				overflow = true;
				child.kill("SIGKILL");
			}
		};

		child.stdout?.on("data", (chunk: Buffer) => collect(chunk, "stdout"));
		child.stderr?.on("data", (chunk: Buffer) => collect(chunk, "stderr"));

		child.on("error", (error) => {
			finish(() => {
				const processError = error as ProcessError;
				processError.stdout = stdout;
				processError.stderr = stderr;
				reject(processError);
			});
		});

		child.on("close", (code, signal) => {
			finish(() => {
				if (code === 0 && !timedOut && !overflow) {
					resolve({ stdout, stderr });
					return;
				}
				const error = new Error(
					overflow
						? "BenchUp returned too much output."
						: timedOut
							? "BenchUp command timed out."
							: `BenchUp command failed with exit code ${code ?? "unknown"}.`,
				) as ProcessError;
				error.stdout = stdout;
				error.stderr = stderr;
				error.code = code;
				error.killed = timedOut || overflow;
				error.signal = signal;
				reject(error);
			});
		});

		if (options.input !== undefined) {
			child.stdin?.end(options.input);
		} else {
			child.stdin?.end();
		}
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

let queueTail: Promise<unknown> = Promise.resolve();

function enqueue<T>(operation: () => Promise<T>): Promise<T> {
	const result = queueTail.then(operation);
	queueTail = result.then(
		() => undefined,
		() => undefined,
	);
	return result;
}

export class BenchUpClient {
	constructor(
		readonly config: BenchUpConfig,
		private readonly callTimeoutMs = 20_000,
	) {}

	async callTool<TResult = Record<string, unknown>>(tool: string, args: Record<string, unknown> = {}): Promise<TResult> {
		return enqueue(async () => {
			const started = Date.now();
			const target = this.config.mode === "live" ? ["--live"] : this.projectTarget();
			streamDeck.logger.debug(`BenchUp CLI: call ${tool}`);
			try {
				const result = await this.runCli(["call", ...target, tool, JSON.stringify(args)], this.callTimeoutMs);
				const parsed = this.parseResult<TResult>(result.stdout);
				streamDeck.logger.debug(`BenchUp CLI: ${tool} completed in ${Date.now() - started} ms`);
				return parsed;
			} catch (error) {
				streamDeck.logger.debug(`BenchUp CLI: ${tool} failed after ${Date.now() - started} ms: ${describeError(error)}`);
				throw error;
			}
		});
	}

	async batch<TResult = Record<string, unknown>>(calls: BatchCall[]): Promise<BatchResult<TResult>> {
		if (calls.length === 0) {
			throw new BenchUpError("A batch needs at least one call.");
		}
		const lines = calls.map((call) => JSON.stringify({ tool: call.tool, arguments: call.arguments ?? {} })).join("\n");
		return enqueue(async () => {
			const started = Date.now();
			const target = this.config.mode === "live" ? ["--live"] : this.projectTarget();
			const tools = calls.map((call) => call.tool).join(", ");
			streamDeck.logger.debug(`BenchUp CLI: batch [${tools}]`);
			try {
				const result = await this.runCli(["call", ...target, "--batch", "-"], this.callTimeoutMs, `${lines}\n`);
				const parsed = this.parseResult<BatchResult<TResult>>(result.stdout);
				streamDeck.logger.debug(`BenchUp CLI: batch [${tools}] completed in ${Date.now() - started} ms`);
				return parsed;
			} catch (error) {
				streamDeck.logger.debug(`BenchUp CLI: batch [${tools}] failed after ${Date.now() - started} ms: ${describeError(error)}`);
				throw error;
			}
		});
	}

	async undo(redo = false): Promise<UndoResult> {
		return enqueue(async () => {
			const started = Date.now();
			const command = redo ? "redo" : "undo";
			const target = this.config.mode === "live" ? ["--live"] : this.projectTarget();
			streamDeck.logger.debug(`BenchUp CLI: ${command}`);
			try {
				const result = await this.runCli([command, ...target], this.callTimeoutMs);
				const parsed = this.parseResult<UndoResult>(result.stdout);
				streamDeck.logger.debug(`BenchUp CLI: ${command} completed in ${Date.now() - started} ms`);
				return parsed;
			} catch (error) {
				streamDeck.logger.debug(`BenchUp CLI: ${command} failed after ${Date.now() - started} ms: ${describeError(error)}`);
				throw error;
			}
		});
	}

	async getProjectInfo(): Promise<{ name?: string; selectionCount: number }> {
		const scene = await this.callTool<SceneResult>("get_scene", { sections: ["selection"] });
		const info = {
			name: scene.project?.name ?? scene.document?.name,
			selectionCount: scene.selection?.length ?? 0,
		};
		streamDeck.logger.debug(`BenchUp CLI: project ${info.name ?? "unnamed"} with ${info.selectionCount} selected`);
		return info;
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

	private async runCli(args: string[], timeout: number, input?: string): Promise<CliResult> {
		const binary = resolveBinary(this.config);
		try {
			return await runProcess(binary, args, {
				env: this.environment(),
				timeout,
				maxBuffer: 32 * 1024 * 1024,
				input,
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
