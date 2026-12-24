import streamDeck from "@elgato/streamdeck";

import { describeError, shortError } from "../benchup/errors.js";
import { lastErrorPayload, recordLastError } from "../last-error.js";
import { badgeImage, type BadgeSpec } from "../render/badge.js";

export type KeyLike = {
	setImage(image?: string): Promise<void>;
	showOk(): Promise<void>;
	showAlert(): Promise<void>;
	setTitle(title?: string): Promise<void>;
};

export const COLORS = {
	neutral: "#9ca3af",
	action: "#38bdf8",
	ok: "#22c55e",
	warn: "#f59e0b",
	error: "#ef4444",
} as const;

export async function paintKey(action: KeyLike, badge: BadgeSpec): Promise<void> {
	await action.setImage(badgeImage(badge)).catch(() => undefined);
}

export async function paintSuccess(action: KeyLike, badge: BadgeSpec): Promise<void> {
	await paintKey(action, badge);
	await action.showOk().catch(() => undefined);
}

export async function paintFailure(
	action: KeyLike,
	top: string,
	error: unknown,
	main = "ERR",
	sub = shortError(error, 22),
): Promise<void> {
	recordLastError(top, error);
	streamDeck.logger.error(`BenchUp ${top.toLowerCase()}: ${describeError(error)}`);
	void streamDeck.ui.sendToPropertyInspector(lastErrorPayload()).catch(() => undefined);
	await paintKey(action, {
		top,
		main,
		sub,
		accent: COLORS.error,
	});
	await action.showAlert().catch(() => undefined);
}
