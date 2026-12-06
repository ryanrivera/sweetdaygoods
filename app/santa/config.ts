export const EVENT_LABEL = "St. Columba Christmas Market";
export const EVENT_DATE_LABEL = "Sunday, December 6"; // shown on the page
export const EVENT_ADDRESS = "3365 Glencolum Drive";
/** Opens the user's maps app (Google Maps link works on iOS and Android). */
export const MAP_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("3365 Glencolum Drive, San Diego, CA")}`;
export const PRICE_CENTS = 2500; // per portrait session; also what Stripe charges
export const CONTACT_EMAIL = "sweetdaygoods@gmail.com"; // for reschedule/cancel requests

export const SLOT_LENGTH_MINUTES = 5;

// Santa takes photos in 45-minute blocks, then a 15-minute break.
// Times are 24-hour "HH:MM"; `breakEnd` is when Santa is back.
export const BLOCKS = [
	{ title: "Morning Magic", start: "11:00", end: "11:45", breakEnd: "12:00" },
	{ title: "Midday Merriment", start: "12:00", end: "12:45", breakEnd: "13:00" },
	{ title: "Afternoon Joy", start: "13:00", end: "13:45", breakEnd: "14:00" },
] as const;

const toMinutes = (hhmm: string) => {
	const [h, m] = hhmm.split(":").map(Number);
	return h * 60 + m;
};
const toId = (minutes: number) =>
	`${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

// Slot ids are each slot's start time, e.g. "11:00", "11:05" ... "13:40".
export const SLOT_GROUPS = BLOCKS.map((block) => {
	const slots: string[] = [];
	for (let m = toMinutes(block.start); m < toMinutes(block.end); m += SLOT_LENGTH_MINUTES) {
		slots.push(toId(m));
	}
	return { ...block, slots };
});

export const SLOT_IDS: string[] = SLOT_GROUPS.flatMap((group) => group.slots);

export function isValidSlot(id: unknown): id is string {
	return typeof id === "string" && SLOT_IDS.includes(id);
}

/** "13:05" -> "1:05 PM" */
export function formatSlot(id: string): string {
	const [h, m] = id.split(":").map(Number);
	const suffix = h >= 12 ? "PM" : "AM";
	const hour = h % 12 === 0 ? 12 : h % 12;
	return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** "11:00–11:45 AM" style label for a block. */
export function formatBlock(block: { start: string; end: string }) {
	const start = formatSlot(block.start);
	const end = formatSlot(block.end);
	const [startTime, startSuffix] = start.split(" ");
	const [, endSuffix] = end.split(" ");
	return startSuffix === endSuffix
		? `${startTime}–${end}`
		: `${start}–${end}`;
}

/* ---------- Photo orders (digital file / 8x10) after the visit ---------- */

export type PhotoProduct = "digital" | "print" | "both";
export type PhotoDelivery = "pickup" | "mail";

export const PHOTO_PRODUCTS: Record<
	PhotoProduct,
	{ label: string; description: string; cents: number; includesPrint: boolean }
> = {
	digital: {
		label: "High-res digital file",
		description: "Emailed to you",
		cents: 1500,
		includesPrint: false,
	},
	print: {
		label: "8×10 print",
		description: "Pick up at St. Columba or mail it",
		cents: 1500,
		includesPrint: true,
	},
	both: {
		label: "Digital + 8×10 print",
		description: "Best value",
		cents: 2500,
		includesPrint: true,
	},
};
export const PHOTO_PRODUCT_IDS = Object.keys(PHOTO_PRODUCTS) as PhotoProduct[];
export const MAIL_SHIPPING_CENTS = 300;
export const WALKIN_VISIT = "walk-in";

export function isPhotoProduct(value: unknown): value is PhotoProduct {
	return typeof value === "string" && value in PHOTO_PRODUCTS;
}
export function isValidVisit(value: unknown): value is string {
	return value === WALKIN_VISIT || isValidSlot(value);
}
export function formatMoney(cents: number): string {
	return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}

/** "$25" for whole dollars, "$25.50" otherwise. */
export const PRICE_LABEL = `$${(PRICE_CENTS / 100).toFixed(PRICE_CENTS % 100 === 0 ? 0 : 2)}`;

/** "11:00 AM – 2:00 PM": when Santa is at the market. */
export const HOURS_LABEL = `${formatSlot(BLOCKS[0].start)} – ${formatSlot(BLOCKS[BLOCKS.length - 1].breakEnd)}`;
