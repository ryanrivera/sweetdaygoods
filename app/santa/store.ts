import { Redis } from "@upstash/redis";
import { SLOT_IDS } from "./config";

// A slot is either held (someone is in Stripe Checkout; expires on its own)
// or booked (payment confirmed; permanent). Both live under the same key so
// a single atomic SET NX is enough to claim a slot.
export type SlotRecord = {
	status: "held" | "booked";
	name: string;
	phone: string;
	sessionId?: string;
};

// Stripe Checkout Sessions last at least 30 minutes; the hold outlives that
// slightly so a payment that completes at the last moment still finds its hold.
export const HOLD_SECONDS = 35 * 60;

let redis: Redis | null = null;
function db() {
	if (!redis) {
		redis = new Redis({
			url: process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL!,
			token: process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN!,
		});
	}
	return redis;
}

const key = (slot: string) => `santa:slot:${slot}`;

export async function takenSlots(): Promise<string[]> {
	const records = await db().mget<(SlotRecord | null)[]>(...SLOT_IDS.map(key));
	return SLOT_IDS.filter((_, i) => records[i]);
}

export async function getSlot(slot: string) {
	return db().get<SlotRecord>(key(slot));
}

/** Atomically claims a slot. Returns false if someone else already has it. */
export async function holdSlot(slot: string, record: SlotRecord) {
	const res = await db().set(key(slot), record, { nx: true, ex: HOLD_SECONDS });
	return res === "OK";
}

export async function attachSession(slot: string, record: SlotRecord) {
	await db().set(key(slot), record, { xx: true, keepTtl: true });
}

export async function releaseSlot(slot: string) {
	await db().del(key(slot));
}

export async function confirmSlot(slot: string, record: SlotRecord) {
	await db().set(key(slot), { ...record, status: "booked" } satisfies SlotRecord);
}

/* ---------- Walk-ins and check-in (used by the staff check-in page) ---------- */

// A walk-in pays online without reserving a time. The webhook records them
// here so staff can see and check them in.
export type WalkinRecord = {
	name: string;
	phone: string;
	sessionId: string;
	paidAt: number; // ms since epoch
};

const WALKIN_INDEX = "santa:walkins";
const CHECKIN_HASH = "santa:checkedin";
const walkinKey = (sessionId: string) => `santa:walkin:${sessionId}`;

/** Check-in ids: a slot id ("13:40") or "walkin:<checkout session id>". */
export const walkinCheckinId = (sessionId: string) => `walkin:${sessionId}`;

export async function recordWalkin(record: WalkinRecord) {
	await db().set(walkinKey(record.sessionId), record);
	await db().sadd(WALKIN_INDEX, record.sessionId);
}

export type RosterEntry = {
	id: string;
	kind: "slot" | "walkin";
	slot?: string;
	name: string;
	phone: string;
	paidAt?: number;
	checkedInAt: number | null;
};

/** Everyone who has paid: booked slots (time order) and walk-ins (paid order). */
export async function roster(): Promise<RosterEntry[]> {
	const [slotRecords, sessionIds, checkedIn] = await Promise.all([
		db().mget<(SlotRecord | null)[]>(...SLOT_IDS.map(key)),
		db().smembers(WALKIN_INDEX),
		db().hgetall<Record<string, number>>(CHECKIN_HASH),
	]);
	const checked = checkedIn ?? {};

	const entries: RosterEntry[] = [];
	SLOT_IDS.forEach((slot, i) => {
		const rec = slotRecords[i];
		// Held slots are people still in Stripe Checkout: not paid yet.
		if (rec?.status !== "booked") return;
		entries.push({
			id: slot,
			kind: "slot",
			slot,
			name: rec.name,
			phone: rec.phone,
			checkedInAt: checked[slot] ?? null,
		});
	});

	const walkins = sessionIds.length
		? (await db().mget<(WalkinRecord | null)[]>(...sessionIds.map(walkinKey))).filter(
				(w): w is WalkinRecord => !!w,
			)
		: [];
	walkins
		.sort((a, b) => a.paidAt - b.paidAt)
		.forEach((w) => {
			const id = walkinCheckinId(w.sessionId);
			entries.push({
				id,
				kind: "walkin",
				name: w.name,
				phone: w.phone,
				paidAt: w.paidAt,
				checkedInAt: checked[id] ?? null,
			});
		});
	return entries;
}

export async function setCheckedIn(id: string, checkedIn: boolean) {
	if (checkedIn) {
		await db().hset(CHECKIN_HASH, { [id]: Date.now() });
	} else {
		await db().hdel(CHECKIN_HASH, id);
	}
}
