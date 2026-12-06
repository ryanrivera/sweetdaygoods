import { createHash, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { roster, setCheckedIn } from "@/app/santa/store";

// Staff-only. The "key" is a long random value kept in SANTA_CHECKIN_KEY; the
// check-in page lives at /checkin?key=... and sends it with every request.
const NO_STORE = { "Cache-Control": "no-store" };

function authorized(key: unknown): boolean {
	const secret = process.env.SANTA_CHECKIN_KEY;
	if (!secret || typeof key !== "string" || !key) return false;
	// Compare hashes so the comparison is constant-time regardless of length.
	const a = createHash("sha256").update(key).digest();
	const b = createHash("sha256").update(secret).digest();
	return timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
	if (!authorized(request.nextUrl.searchParams.get("key"))) {
		return NextResponse.json({ error: "Not authorized." }, { status: 401, headers: NO_STORE });
	}
	try {
		return NextResponse.json({ roster: await roster() }, { headers: NO_STORE });
	} catch (err) {
		console.error("Could not load Santa check-in roster", err);
		return NextResponse.json({ error: "Could not load the list." }, { status: 500, headers: NO_STORE });
	}
}

export async function POST(request: NextRequest) {
	const body = await request.json().catch(() => null);
	if (!authorized(body?.key)) {
		return NextResponse.json({ error: "Not authorized." }, { status: 401, headers: NO_STORE });
	}
	const id: unknown = body?.id;
	if (typeof id !== "string" || !id || id.length > 100 || typeof body?.checkedIn !== "boolean") {
		return NextResponse.json({ error: "Bad request." }, { status: 400, headers: NO_STORE });
	}
	try {
		await setCheckedIn(id, body.checkedIn);
		return NextResponse.json({ ok: true }, { headers: NO_STORE });
	} catch (err) {
		console.error("Could not update Santa check-in", err);
		return NextResponse.json({ error: "Could not save." }, { status: 500, headers: NO_STORE });
	}
}
