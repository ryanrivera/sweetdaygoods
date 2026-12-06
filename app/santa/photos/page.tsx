import { Alfa_Slab_One, Fredoka } from "next/font/google";
import type { Metadata, Viewport } from "next";
import PhotoOrder from "./photo-order";
import "../santa.css";

const alfa = Alfa_Slab_One({
	subsets: ["latin"],
	weight: "400",
	variable: "--font-alfa",
});

const fredoka = Fredoka({
	subsets: ["latin"],
	variable: "--font-fredoka",
});

// Santa icons (Twemoji, CC-BY 4.0) replace the site-wide favicon on this page.
export const metadata: Metadata = {
	icons: {
		icon: [
			{ url: "/santa/favicon.ico", sizes: "any" },
			{ url: "/santa/icon.svg", type: "image/svg+xml" },
			{ url: "/santa/icon.png", type: "image/png", sizes: "96x96" },
		],
		apple: [{ url: "/santa/apple-icon.png", sizes: "180x180" }],
	},
	title: "Order your Santa photo — St. Columba Christmas Market",
	description:
		"Order an 8x10 print and/or a high-resolution digital file of your photo with Santa at the St. Columba Christmas Market.",
};

export const viewport: Viewport = {
	themeColor: "#45d2ac",
};

export default function Page() {
	return (
		<div className={`${alfa.variable} ${fredoka.variable} flex-1`}>
			<PhotoOrder />
		</div>
	);
}
