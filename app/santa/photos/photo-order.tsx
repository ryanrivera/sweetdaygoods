"use client";

import { useState } from "react";
import Snowfall, { TwinklingDots } from "../snowfall";
import {
	CONTACT_EMAIL,
	EVENT_LABEL,
	MAIL_SHIPPING_CENTS,
	PHOTO_PRODUCTS,
	PHOTO_PRODUCT_IDS,
	SLOT_GROUPS,
	WALKIN_VISIT,
	formatMoney,
	formatSlot,
	type PhotoDelivery,
	type PhotoProduct,
} from "../config";

function thanksRequested() {
	if (typeof window === "undefined") return false;
	return new URLSearchParams(window.location.search).get("thanks") === "1";
}

export default function PhotoOrder() {
	const [product, setProduct] = useState<PhotoProduct>("both");
	const [delivery, setDelivery] = useState<PhotoDelivery>("pickup");
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [visit, setVisit] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [thanks] = useState(thanksRequested);

	const item = PHOTO_PRODUCTS[product];
	const mailed = item.includesPrint && delivery === "mail";
	const total = item.cents + (mailed ? MAIL_SHIPPING_CENTS : 0);

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!visit) {
			setError("Please choose when you visited Santa.");
			return;
		}
		setSubmitting(true);
		setError(null);
		try {
			const res = await fetch("/api/santa/photos/checkout", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ name, email, visit, product, delivery }),
			});
			const data = await res.json();
			if (!res.ok || !data.url) {
				setError(data.error ?? "Something went wrong. Please try again.");
				setSubmitting(false);
				return;
			}
			window.location.href = data.url;
		} catch {
			setError("Something went wrong. Please try again.");
			setSubmitting(false);
		}
	}

	if (thanks) {
		return (
			<div className="santa-page">
				<TwinklingDots />
				<section className="relative px-6 pt-16 pb-24 text-center">
					<div className="santa-pop relative z-[1] mx-auto max-w-[420px]">
						<h1 className="santa-title text-[40px]">THANK YOU!</h1>
						<p className="mt-8 text-[19px] leading-snug font-semibold" style={{ color: "var(--ink-dark)" }}>
							Your order is in. A receipt is on its way to your email.
						</p>
						<p className="mt-4 text-[16px] leading-snug font-medium" style={{ color: "var(--ink-dark)" }}>
							We&apos;ll email your digital file and let you know when your 8×10 is ready. Questions?
							Email{" "}
							<a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
								{CONTACT_EMAIL}
							</a>
							.
						</p>
					</div>
				</section>
				<Snowfall />
				<div className="santa-frame" aria-hidden="true" />
			</div>
		);
	}

	return (
		<div className="santa-page">
			<TwinklingDots />
			<section className="relative px-6 pt-12 pb-6 text-center">
				<div className="relative z-[1] mx-auto max-w-[420px]">
					<p
						className="text-[16px] font-bold tracking-[0.1em] uppercase"
						style={{ color: "var(--cream)", textShadow: "0 2px 0 rgba(15,90,70,0.45)" }}
					>
						{EVENT_LABEL}
					</p>
					<h1 className="santa-title mt-3 text-[40px] leading-[1.05]">
						YOUR SANTA
						<br />
						PHOTO
					</h1>
					<p className="mx-auto mt-5 max-w-[300px] text-[18px] leading-snug font-semibold" style={{ color: "var(--ink-dark)" }}>
						Love your photo? Order an 8×10 print or a high-res digital file.
					</p>
				</div>
			</section>

			<form id="photo-form" onSubmit={handleSubmit} className="relative mx-auto max-w-[460px] space-y-5 px-5 pb-44">
				<section className="santa-card p-5">
					<div className="flex items-center gap-3">
						<span className="santa-step">1</span>
						<h2 className="text-[22px] font-bold">What would you like?</h2>
					</div>
					<div className="mt-4 space-y-2.5" role="radiogroup" aria-label="Photo product">
						{PHOTO_PRODUCT_IDS.map((id) => (
							<label key={id} className="santa-option" data-checked={product === id}>
								<input
									type="radio"
									name="product"
									value={id}
									checked={product === id}
									onChange={() => setProduct(id)}
								/>
								<span>
									<span className="santa-option-title">{PHOTO_PRODUCTS[id].label}</span>
									<span className="santa-option-sub">{PHOTO_PRODUCTS[id].description}</span>
								</span>
								<span className="santa-option-price">{formatMoney(PHOTO_PRODUCTS[id].cents)}</span>
							</label>
						))}
					</div>

					{item.includesPrint && (
						<div className="mt-5">
							<h3 className="santa-block-title">
								<span>Getting your 8×10</span>
							</h3>
							<div className="mt-2 space-y-2.5" role="radiogroup" aria-label="8x10 delivery">
								<label className="santa-option" data-checked={delivery === "pickup"}>
									<input
										type="radio"
										name="delivery"
										value="pickup"
										checked={delivery === "pickup"}
										onChange={() => setDelivery("pickup")}
									/>
									<span>
										<span className="santa-option-title">Pick up at St. Columba</span>
										<span className="santa-option-sub">We&apos;ll email you when it&apos;s ready</span>
									</span>
									<span className="santa-option-price">Free</span>
								</label>
								<label className="santa-option" data-checked={delivery === "mail"}>
									<input
										type="radio"
										name="delivery"
										value="mail"
										checked={delivery === "mail"}
										onChange={() => setDelivery("mail")}
									/>
									<span>
										<span className="santa-option-title">Mail it to me</span>
										<span className="santa-option-sub">You&apos;ll add your address at checkout</span>
									</span>
									<span className="santa-option-price">+{formatMoney(MAIL_SHIPPING_CENTS)}</span>
								</label>
							</div>
						</div>
					)}
				</section>

				<section className="santa-card p-5">
					<div className="flex items-center gap-3">
						<span className="santa-step">2</span>
						<h2 className="text-[22px] font-bold">Help us find your photo</h2>
					</div>
					<div className="mt-4">
						<label className="santa-label" htmlFor="photo-name">
							Name
						</label>
						<input
							id="photo-name"
							className="santa-input"
							required
							maxLength={60}
							autoComplete="name"
							enterKeyHint="next"
							placeholder="Name used for your visit"
							value={name}
							onChange={(e) => setName(e.target.value)}
						/>
					</div>
					<div className="mt-3">
						<label className="santa-label" htmlFor="photo-email">
							Email
						</label>
						<input
							id="photo-email"
							className="santa-input"
							required
							type="email"
							inputMode="email"
							maxLength={100}
							autoComplete="email"
							enterKeyHint="next"
							placeholder="you@example.com"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
						/>
					</div>
					<div className="mt-3">
						<label className="santa-label" htmlFor="photo-visit">
							When did you visit Santa?
						</label>
						<select
							id="photo-visit"
							className="santa-input"
							required
							value={visit}
							onChange={(e) => {
								setVisit(e.target.value);
								setError(null);
							}}
						>
							<option value="" disabled>
								Choose your time
							</option>
							<option value={WALKIN_VISIT}>Walk-in (no reserved time)</option>
							{SLOT_GROUPS.map((group) => (
								<optgroup key={group.start} label={group.title}>
									{group.slots.map((slot) => (
										<option key={slot} value={slot}>
											{formatSlot(slot)}
										</option>
									))}
								</optgroup>
							))}
						</select>
						<p className="mt-2 text-[13px]" style={{ color: "var(--ink-soft)" }}>
							We use this to match your order to your photo.
						</p>
					</div>
				</section>
			</form>

			<div className="santa-bar">
				<div className="mx-auto max-w-[460px]">
					{error && (
						<p role="alert" className="santa-cta-error">
							{error}
						</p>
					)}
					<button type="submit" form="photo-form" disabled={submitting} className="santa-cta">
						{submitting ? "Starting checkout…" : `Pay ${formatMoney(total)}`}
					</button>
				</div>
			</div>

			<Snowfall />
			<div className="santa-frame" aria-hidden="true" />
		</div>
	);
}
