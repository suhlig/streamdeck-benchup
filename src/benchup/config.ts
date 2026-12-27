export type BenchUpMode = "live" | "file";

export type StoredSettings = {
	mode?: string;
	benchupPath?: string;
	projectPath?: string;
	agentToken?: string;
	bridgePort?: string;
	docsUrl?: string;
	logLevel?: string;
	grainProject?: string;
	grainAxis?: string;
	materialProject?: string;
	materialSlots?: Record<string, string>;
};

export type BenchUpConfig = {
	mode: BenchUpMode;
	binaryPath?: string;
	projectPath?: string;
	token?: string;
	bridgePort?: string;
};

function text(value: unknown): string | undefined {
	return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

export function resolveConfig(stored: StoredSettings = {}, env: NodeJS.ProcessEnv = process.env): BenchUpConfig {
	const mode: BenchUpMode = stored.mode === "file" || stored.mode === "live" ? stored.mode : env.BENCHUP_MODE === "file" ? "file" : "live";

	return {
		mode,
		binaryPath: text(stored.benchupPath) ?? text(env.BENCHUP_BIN),
		projectPath: text(stored.projectPath) ?? text(env.BENCHUP_PROJECT_PATH),
		token: text(stored.agentToken) ?? text(env.BENCHUP_AGENT_TOKEN),
		bridgePort: text(stored.bridgePort) ?? text(env.BENCHUP_BRIDGE_PORT),
	};
}
