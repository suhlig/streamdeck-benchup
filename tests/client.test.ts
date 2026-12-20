import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { BenchUpClient } from "../src/benchup/client.js";
import { BenchUpError } from "../src/benchup/errors.js";
import { hasBenchup } from "./benchup.js";

const describeWithBenchup = hasBenchup() ? describe : describe.skip;

describeWithBenchup("BenchUpClient (file mode)", () => {
	let directory: string;
	let projectPath: string;

	beforeAll(() => {
		directory = mkdtempSync(path.join(os.tmpdir(), "benchup-streamdeck-test-"));
		projectPath = path.join(directory, "test.bup");
		execFileSync("benchup", ["new", projectPath, "--name", "StreamDeckTest"]);
	});

	afterAll(() => {
		rmSync(directory, { recursive: true, force: true });
	});

	function client(): BenchUpClient {
		return new BenchUpClient({
			mode: "file",
			projectPath,
		});
	}

	it("reads project information from get_scene", async () => {
		const info = await client().getProjectInfo();
		expect(info.name).toBe("StreamDeckTest");
		expect(info.selectionCount).toBe(0);
	});

	it("creates a board, checks it, and steps through undo and redo", async () => {
		const benchup = client();
		await benchup.callTool("create_board", {
			name: "Shelf",
			origin_mm: [0, 0, 0],
			size_mm: [500, 300, 18],
			grain_axis: "x",
		});

		const checked = await benchup.callTool<{ boards?: number; passed?: boolean }>("check_model", {});
		expect(checked.boards).toBe(1);
		expect(checked.passed).toBe(true);

		const undone = await benchup.undo();
		expect(undone.ok).toBe(true);
		expect((await benchup.getProjectInfo()).name).toBe("StreamDeckTest");

		const afterUndo = await benchup.callTool<{ boards?: number }>("check_model", {});
		expect(afterUndo.boards).toBe(0);

		const redone = await benchup.undo(true);
		expect(redone.ok).toBe(true);
		const afterRedo = await benchup.callTool<{ boards?: number }>("check_model", {});
		expect(afterRedo.boards).toBe(1);
	});


	it("reports a friendly error when file mode has no project path", async () => {
		const benchup = new BenchUpClient({ mode: "file" });
		await expect(benchup.callTool("check_model", {})).rejects.toBeInstanceOf(BenchUpError);
		await expect(benchup.callTool("check_model", {})).rejects.toThrow(/No BenchUp project file is configured/);
	});

	it("reports a friendly error when the binary is missing", async () => {
		const benchup = new BenchUpClient({
			mode: "file",
			projectPath,
			binaryPath: "/definitely/not/a/benchup-binary",
		});
		await expect(benchup.callTool("check_model", {})).rejects.toThrow(/Could not find the BenchUp CLI/);
	});
});
