import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { EVENT_LABEL, PRICE_CENTS } from "@/app/santa/config";

const MAX_NAME_PART_LENGTH = 30;
const MAX_PHONE_LENGTH = 30;

// A walk-in pays for a visit without reserving a time. Nothing is held in
// Redis: the payment (name and phone in the metadata) is the record.
export async function POST(request: NextRequest) {
	if (!process.env.STRIPE_SECRET_KEY) {
		return NextResponse.json({ error: "Checkout is not configured yet." }, { status: 500 });
	}

	const body = await request.json().catch(() => null);
	const firstName = typeof body?.firstName === "string" ? body.firstName.trim() : "";
	const lastName = typeof body?.lastName === "string" ? body.lastName.trim() : "";
	const phone = typeof body?.phone === "string" ? body.phone.trim() : "";

	if (
		!firstName ||
		!lastName ||
		firstName.length > MAX_NAME_PART_LENGTH ||
		lastName.length > MAX_NAME_PART_LENGTH
	) {
		return NextResponse.json({ error: "Please enter your first and last name." }, { status: 400 });
	}
	if (phone.length > MAX_PHONE_LENGTH || phone.replace(/\D/g, "").length < 10) {
		return NextResponse.json({ error: "Please enter a valid phone number." }, { status: 400 });
	}

	const name = `${firstName} ${lastName}`;
	const metadata = { type: "santa-walkin", name, phone };

	try {
		const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
		const session = await stripe.checkout.sessions.create({
			mode: "payment",
			line_items: [
				{
					quantity: 1,
					price_data: {
						currency: "usd",
						unit_amount: PRICE_CENTS,
						product_data: {
							name: "Portrait with Santa: Walk-in",
							description: `${EVENT_LABEL}. Includes an instant 4x6 print. Walk-in for ${name}; reserved times are served first.`,
						},
					},
				},
			],
			metadata,
			payment_intent_data: { metadata },
			success_url: `${request.nextUrl.origin}/santa?walkin=paid`,
			cancel_url: `${request.nextUrl.origin}/santa`,
		});
		return NextResponse.json({ url: session.url });
	} catch (err) {
		console.error("Santa walk-in checkout session creation failed", err);
		return NextResponse.json(
			{ error: "Could not start checkout. Please try again." },
			{ status: 500 },
		);
	}
}
