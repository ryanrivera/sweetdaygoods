import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import {
	MAIL_SHIPPING_CENTS,
	PHOTO_PRODUCTS,
	WALKIN_VISIT,
	formatSlot,
	isPhotoProduct,
	isValidVisit,
} from "@/app/santa/config";

const MAX_NAME_LENGTH = 60;
const MAX_EMAIL_LENGTH = 100;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Orders live in Stripe (name, email, visit and delivery are in the session
// metadata), so no webhook handling is needed for them.
export async function POST(request: NextRequest) {
	if (!process.env.STRIPE_SECRET_KEY) {
		return NextResponse.json({ error: "Checkout is not configured yet." }, { status: 500 });
	}

	const body = await request.json().catch(() => null);
	const name = typeof body?.name === "string" ? body.name.trim() : "";
	const email = typeof body?.email === "string" ? body.email.trim() : "";
	const visit: unknown = body?.visit;
	const product: unknown = body?.product;
	const delivery = body?.delivery === "mail" ? "mail" : "pickup";

	if (!name || name.length > MAX_NAME_LENGTH) {
		return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
	}
	if (!EMAIL_PATTERN.test(email) || email.length > MAX_EMAIL_LENGTH) {
		return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
	}
	if (!isValidVisit(visit)) {
		return NextResponse.json({ error: "Please tell us when you visited Santa." }, { status: 400 });
	}
	if (!isPhotoProduct(product)) {
		return NextResponse.json({ error: "Please choose what you'd like to order." }, { status: 400 });
	}

	const item = PHOTO_PRODUCTS[product];
	const mailed = item.includesPrint && delivery === "mail";
	const visitLabel = visit === WALKIN_VISIT ? "Walk-in" : formatSlot(visit);
	const metadata = {
		type: "santa-photos",
		name,
		email,
		visit,
		product,
		delivery: item.includesPrint ? delivery : "none",
	};

	try {
		const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
		const session = await stripe.checkout.sessions.create({
			mode: "payment",
			customer_email: email,
			line_items: [
				{
					quantity: 1,
					price_data: {
						currency: "usd",
						unit_amount: item.cents,
						product_data: {
							name: `Santa photo: ${item.label}`,
							description: `For ${name}. Visit: ${visitLabel}.`,
						},
					},
				},
			],
			...(mailed
				? {
						shipping_address_collection: { allowed_countries: ["US" as const] },
						shipping_options: [
							{
								shipping_rate_data: {
									type: "fixed_amount" as const,
									display_name: "Mail my 8×10",
									fixed_amount: { amount: MAIL_SHIPPING_CENTS, currency: "usd" },
								},
							},
						],
					}
				: {}),
			metadata,
			payment_intent_data: { metadata },
			success_url: `${request.nextUrl.origin}/photos?thanks=1`,
			cancel_url: `${request.nextUrl.origin}/photos`,
		});
		return NextResponse.json({ url: session.url });
	} catch (err) {
		console.error("Santa photo checkout session creation failed", err);
		return NextResponse.json(
			{ error: "Could not start checkout. Please try again." },
			{ status: 500 },
		);
	}
}
