import { spawnSync } from "node:child_process";

export function hasBenchup(): boolean {
	return spawnSync("benchup", [], { stdio: "ignore" }).error === undefined;
}
