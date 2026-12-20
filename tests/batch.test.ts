import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { BenchUpClient } from "../src/benchup/client.js";
import { hasBenchup } from "./benchup.js";

const describeWithBenchup = hasBenchup() ? describe : describe.skip;

describeWithBenchup("BenchUpClient batches", () => {
	let directory: string;
	let projectPath: string;

	beforeAll(() => {
		directory = mkdtempSync(path.join(os.tmpdir(), "benchup-batch-test-"));
		projectPath = path.join(directory, "batch.bup");
		execFileSync("benchup", ["new", projectPath, "--name", "BatchTest"]);
	});

	afterAll(() => {
		rmSync(directory, { recursive: true, force: true });
	});

	function client(): BenchUpClient {
		return new BenchUpClient({ mode: "file", projectPath });
	}

	it("runs a batch as one undo step and reports every result", async () => {
		const benchup = client();
		const created = await benchup.batch([
			{
				tool: "create_board",
				arguments: { name: "Bottom", origin_mm: [0, 0, 0], size_mm: [400, 18, 18], grain_axis: "x" },
			},
			{
				tool: "create_board",
				arguments: { name: "Shelf", origin_mm: [0, 9, 100], size_mm: [382, 18, 18], grain_axis: "x" },
			},
		]);
		expect(created.results?.length).toBe(2);
		expect((await benchup.callTool<{ boards?: number }>("check_model", {})).boards).toBe(2);

		await benchup.undo();
		expect((await benchup.callTool<{ boards?: number }>("check_model", {})).boards).toBe(0);
	});

	it("rolls back the whole batch when one call fails", async () => {
		const benchup = client();
		await expect(
			benchup.batch([
				{
					tool: "create_board",
					arguments: { name: "Side", origin_mm: [0, 0, 0], size_mm: [400, 18, 1800] },
				},
				{ tool: "add_joint", arguments: { a: 999, b: 998, kind: "finger" } },
			]),
		).rejects.toThrow(/unknown id/);
		expect((await benchup.callTool<{ boards?: number }>("check_model", {})).boards).toBe(0);
	});

	it("adds a joint and can flip its roles", async () => {
		const benchup = client();
		const boards = await benchup.batch([
			{
				tool: "create_board",
				arguments: { name: "Side", origin_mm: [0, 0, 0], size_mm: [400, 18, 1800], grain_axis: "z" },
			},
			{
				tool: "create_board",
				arguments: { name: "Shelf", origin_mm: [0, 9, 500], size_mm: [382, 18, 300], grain_axis: "x" },
			},
		]);
		const side = (boards.results?.[0] as { created?: number[] }).created?.[0];
		const shelf = (boards.results?.[1] as { created?: number[] }).created?.[0];
		expect(side).toBeTypeOf("number");
		expect(shelf).toBeTypeOf("number");

		const jointed = await benchup.batch([
			{ tool: "add_joint", arguments: { a: side, b: shelf, kind: "tongue_groove" } },
			{ tool: "check_model", arguments: { only_new: true } },
		]);
		const joint = (jointed.results?.[0] as { joint_id?: number }).joint_id;
		expect(joint).toBeTypeOf("number");
		const check = jointed.results?.[1] as { issues?: Array<{ kind?: string }> };
		expect(check.issues?.some((issue) => issue.kind === "joint_roles_reversed")).toBe(true);

		// The wrong roles still cut, but flip_joint corrects them.
		await benchup.callTool("flip_joint", { ids: [joint] });
		const after = await benchup.callTool<{ passed?: boolean; issues?: Array<{ kind?: string }> }>("check_model", {});
		expect(after.issues?.some((issue) => issue.kind === "joint_roles_reversed")).not.toBe(true);
		expect(after.passed).toBe(true);
	});
});
