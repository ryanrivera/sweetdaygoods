import { Fredoka } from "next/font/google";
import type { Metadata, Viewport } from "next";
import Checkin from "./checkin";
import "../santa.css";

const fredoka = Fredoka({
	subsets: ["latin"],
	variable: "--font-fredoka",
});

// Staff tool: keep it out of search results.
export const metadata: Metadata = {
	title: "Santa check-in",
	robots: { index: false, follow: false },
	icons: {
		icon: [
			{ url: "/santa/favicon.ico", sizes: "any" },
			{ url: "/santa/icon.svg", type: "image/svg+xml" },
		],
		apple: [{ url: "/santa/apple-icon.png", sizes: "180x180" }],
	},
};

export const viewport: Viewport = {
	themeColor: "#45d2ac",
};

export default function Page() {
	return (
		<div className={`${fredoka.variable} flex-1`}>
			<Checkin />
		</div>
	);
}
