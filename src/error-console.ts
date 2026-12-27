import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

import streamDeck from "@elgato/streamdeck";

import { ERROR_CONSOLE_HTML } from "./error-console-page.js";
import { getErrors } from "./last-error.js";
import { applyPluginLogLevel, currentPluginLogLevel, parsePluginLogLevel } from "./log-level.js";
import { handleLogCommand } from "./logging.js";
import { saveStoredLogLevel } from "./settings.js";

const DEFAULT_PORT = 47616;
const PORT_ATTEMPTS = 10;
const MAX_JSON_BODY_BYTES = 4096;

let server: Server | undefined;
let consoleUrl: string | undefined;
let starting: Promise<string> | undefined;

function basePort(): number {
	const raw = process.env.BENCHUP_ERROR_CONSOLE_PORT;
	if (raw === undefined || raw.trim() === "") {
		return DEFAULT_PORT;
	}
	const port = Number(raw);
	return Number.isInteger(port) && port >= 1 && port <= 65535 ? port : DEFAULT_PORT;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
	const payload = JSON.stringify(body);
	res.writeHead(status, {
		"Content-Type": "application/json; charset=utf-8",
		"Cache-Control": "no-store",
		"Content-Length": Buffer.byteLength(payload),
	});
	res.end(payload);
}

function sendHtml(res: ServerResponse): void {
	res.writeHead(200, {
		"Content-Type": "text/html; charset=utf-8",
		"Cache-Control": "no-store",
		"Content-Length": Buffer.byteLength(ERROR_CONSOLE_HTML),
	});
	res.end(ERROR_CONSOLE_HTML);
}

function acceptsJsonPost(req: IncomingMessage): boolean {
	if (req.method !== "POST") {
		return false;
	}
	const contentType = String(req.headers["content-type"] ?? "").toLowerCase();
	if (!contentType.startsWith("application/json")) {
		return false;
	}
	const origin = req.headers.origin;
	const host = req.headers.host;
	if (origin && host && origin !== `http://${host}`) {
		return false;
	}
	return true;
}

function readJsonBody(req: IncomingMessage, limit = MAX_JSON_BODY_BYTES): Promise<string> {
	return new Promise((resolve, reject) => {
		let size = 0;
		let tooLarge = false;
		const chunks: Buffer[] = [];
		req.on("data", (chunk: Buffer) => {
			if (tooLarge) {
				return;
			}
			size += chunk.length;
			if (size > limit) {
				tooLarge = true;
				chunks.length = 0;
				reject(new Error("Request body too large."));
				return;
			}
			chunks.push(chunk);
		});
		req.on("end", () => {
			if (!tooLarge) {
				resolve(Buffer.concat(chunks).toString("utf8"));
			}
		});
		req.on("error", reject);
	});
}

async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
	const url = new URL(req.url ?? "/", "http://127.0.0.1");
	const path = url.pathname;

	if (req.method === "GET" && (path === "/" || path === "/index.html")) {
		sendHtml(res);
		return;
	}

	if (req.method === "GET" && path === "/api/state") {
		const log = await handleLogCommand("logTail");
		sendJson(res, 200, {
			errors: getErrors().slice().reverse(),
			log,
			logLevel: currentPluginLogLevel(),
		});
		return;
	}

	if (path === "/api/open-log" || path === "/api/reveal-log") {
		if (!acceptsJsonPost(req)) {
			req.resume();
			sendJson(res, 403, { ok: false, error: "Forbidden." });
			return;
		}
		req.resume();
		const result = await handleLogCommand(path === "/api/open-log" ? "openLog" : "revealLog");
		if (!result.ok) {
			streamDeck.logger.warn(`BenchUp error console: ${result.error ?? "log action failed"}`);
		}
		sendJson(res, result.ok ? 200 : 500, result);
		return;
	}

	if (path === "/api/log-level") {
		if (!acceptsJsonPost(req)) {
			req.resume();
			sendJson(res, 403, { ok: false, error: "Forbidden." });
			return;
		}
		let body: unknown;
		try {
			body = JSON.parse(await readJsonBody(req));
		} catch (error) {
			sendJson(res, 400, { ok: false, error: `Expected a JSON body: ${String(error)}` });
			return;
		}
		const level = parsePluginLogLevel((body as { level?: unknown } | null)?.level);
		if (!level) {
			sendJson(res, 400, { ok: false, error: "Unknown log level. Use error, warn, info or debug." });
			return;
		}
		const applied = applyPluginLogLevel(level);
		streamDeck.logger.info(`BenchUp: log level set to ${applied}`);
		void saveStoredLogLevel(applied).catch((error) => {
			streamDeck.logger.warn(`BenchUp: could not save the log level: ${String(error)}`);
		});
		sendJson(res, 200, { ok: true, level: applied });
		return;
	}

	sendJson(res, 404, { ok: false, error: "Not found." });
}

function listenOn(server: Server, port: number): Promise<void> {
	return new Promise((resolve, reject) => {
		const onError = (error: Error) => {
			server.off("listening", onListening);
			reject(error);
		};
		const onListening = () => {
			server.off("error", onError);
			resolve();
		};
		server.once("error", onError);
		server.once("listening", onListening);
		server.listen(port, "127.0.0.1");
	});
}

function createConsoleServer(): Server {
	return createServer((req, res) => {
		void handleRequest(req, res).catch((error) => {
			streamDeck.logger.warn(`BenchUp error console request failed: ${String(error)}`);
			if (!res.headersSent) {
				sendJson(res, 500, { ok: false, error: String(error) });
			} else {
				res.end();
			}
		});
	});
}

export async function errorConsoleUrl(): Promise<string> {
	if (consoleUrl !== undefined) {
		return consoleUrl;
	}
	if (starting !== undefined) {
		return starting;
	}
	starting = (async () => {
		const base = basePort();
		for (let offset = 0; offset < PORT_ATTEMPTS; offset += 1) {
			const port = base + offset;
			if (port > 65535) {
				break;
			}
			const candidate = createConsoleServer();
			try {
				await listenOn(candidate, port);
				candidate.on("error", (error) => {
					streamDeck.logger.warn(`BenchUp error console server error: ${String(error)}`);
				});
				candidate.unref?.();
				server = candidate;
				consoleUrl = `http://127.0.0.1:${port}/`;
				streamDeck.logger.info(`BenchUp: error console listening at ${consoleUrl}`);
				return consoleUrl;
			} catch (error) {
				if (candidate.listening) {
					candidate.close();
				}
				if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE") {
					throw error;
				}
			}
		}

		const candidate = createConsoleServer();
		await listenOn(candidate, 0);
		candidate.on("error", (error) => {
			streamDeck.logger.warn(`BenchUp error console server error: ${String(error)}`);
		});
		candidate.unref?.();
		server = candidate;
		const address = candidate.address();
		const port = typeof address === "object" && address !== null ? address.port : base;
		consoleUrl = `http://127.0.0.1:${port}/`;
		streamDeck.logger.info(`BenchUp: error console listening at ${consoleUrl}`);
		return consoleUrl;
	})();
	try {
		return await starting;
	} finally {
		starting = undefined;
	}
}

export function errorConsolePort(): number | undefined {
	const address = server?.address();
	return typeof address === "object" && address !== null ? address.port : undefined;
}
