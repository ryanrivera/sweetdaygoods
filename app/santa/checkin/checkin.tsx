"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatSlot } from "../config";

type Entry = {
	id: string;
	kind: "slot" | "walkin";
	slot?: string;
	name: string;
	phone: string;
	paidAt?: number;
	checkedInAt: number | null;
};

const KEY_STORAGE = "santa-checkin-key";

function readKey(): string {
	const fromUrl = new URLSearchParams(window.location.search).get("key");
	if (fromUrl) {
		try {
			sessionStorage.setItem(KEY_STORAGE, fromUrl);
		} catch {
			/* storage can be blocked; the URL still works */
		}
		return fromUrl;
	}
	try {
		return sessionStorage.getItem(KEY_STORAGE) ?? "";
	} catch {
		return "";
	}
}

export default function Checkin() {
	// null until mounted: the key comes from the URL, which the server can't see.
	const [key, setKey] = useState<string | null>(null);
	const [entries, setEntries] = useState<Entry[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [denied, setDenied] = useState(false);
	const [query, setQuery] = useState("");
	const [waitingOnly, setWaitingOnly] = useState(false);
	const [pending, setPending] = useState<Set<string>>(new Set());

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect -- reads the URL after mount
		setKey(readKey());
	}, []);

	const load = useCallback(async () => {
		if (!key) return;
		try {
			const res = await fetch(`/api/santa/checkin?key=${encodeURIComponent(key)}`, { cache: "no-store" });
			if (res.status === 401) {
				setDenied(true);
				return;
			}
			if (!res.ok) throw new Error();
			const data = await res.json();
			setEntries(data.roster);
			setError(null);
		} catch {
			setError("Couldn't refresh. Retrying…");
		}
	}, [key]);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
		load();
		const id = setInterval(load, 10_000);
		return () => clearInterval(id);
	}, [load]);

	async function toggle(entry: Entry) {
		const next = entry.checkedInAt === null;
		setPending((p) => new Set(p).add(entry.id));
		// Optimistic update, rolled back if the save fails.
		setEntries((list) =>
			list?.map((e) => (e.id === entry.id ? { ...e, checkedInAt: next ? Date.now() : null } : e)) ?? null,
		);
		try {
			const res = await fetch("/api/santa/checkin", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ key, id: entry.id, checkedIn: next }),
			});
			if (!res.ok) throw new Error();
			setError(null);
		} catch {
			setError("Couldn't save that check-in. Try again.");
			setEntries((list) =>
				list?.map((e) => (e.id === entry.id ? { ...e, checkedInAt: entry.checkedInAt } : e)) ?? null,
			);
		}
		setPending((p) => {
			const n = new Set(p);
			n.delete(entry.id);
			return n;
		});
	}

	const q = query.trim().toLowerCase();
	const visible = useMemo(() => {
		return (entries ?? []).filter((e) => {
			if (waitingOnly && e.checkedInAt !== null) return false;
			if (!q) return true;
			const label = e.slot ? formatSlot(e.slot).toLowerCase() : "walk-in";
			return (
				e.name.toLowerCase().includes(q) ||
				e.phone.replace(/\D/g, "").includes(q.replace(/\D/g, "") || "\u0000") ||
				label.includes(q)
			);
		});
	}, [entries, q, waitingOnly]);

	const total = entries?.length ?? 0;
	const arrived = entries?.filter((e) => e.checkedInAt !== null).length ?? 0;
	const slots = visible.filter((e) => e.kind === "slot");
	const walkins = visible.filter((e) => e.kind === "walkin");

	if (key === null) {
		return <div className="santa-page" style={{ background: "var(--teal)" }} />;
	}

	if (!key || denied) {
		return (
			<div className="santa-page" style={{ background: "var(--teal)" }}>
				<p className="px-6 py-24 text-center text-lg font-semibold" style={{ color: "var(--ink-dark)" }}>
					This page is for the Santa photo team. Open it from the link you were given.
				</p>
			</div>
		);
	}

	return (
		<div className="santa-page">
			<header className="sticky top-0 z-10 px-4 pt-4 pb-3" style={{ background: "var(--teal)", borderBottom: "3px solid var(--cream)" }}>
				<div className="mx-auto max-w-[560px]">
					<div className="flex items-baseline justify-between">
						<h1 className="text-[22px] font-bold" style={{ color: "var(--ink-dark)" }}>
							Santa check-in
						</h1>
						<p className="text-[16px] font-bold" style={{ color: "var(--red-deep)" }} aria-live="polite">
							{entries ? `${arrived} of ${total} here` : "Loading…"}
						</p>
					</div>
					<div className="mt-3 flex gap-2">
						<input
							className="santa-input"
							type="search"
							inputMode="search"
							placeholder="Search name, phone or time"
							aria-label="Search guests"
							value={query}
							onChange={(e) => setQuery(e.target.value)}
						/>
						<button
							type="button"
							className="santa-jump shrink-0"
							aria-pressed={waitingOnly}
							onClick={() => setWaitingOnly((v) => !v)}
							style={waitingOnly ? { background: "var(--red)", color: "var(--cream)" } : undefined}
						>
							Waiting
						</button>
					</div>
					{error && (
						<p role="alert" className="santa-cta-error mt-2">
							{error}
						</p>
					)}
				</div>
			</header>

			<main className="mx-auto max-w-[560px] space-y-6 px-4 pt-4 pb-16">
				{entries === null ? (
					<p className="py-16 text-center font-semibold" style={{ color: "var(--ink-dark)" }}>
						Loading the list…
					</p>
				) : visible.length === 0 ? (
					<p className="py-16 text-center font-semibold" style={{ color: "var(--ink-dark)" }}>
						{total === 0 ? "No paid bookings yet." : "No one matches."}
					</p>
				) : (
					<>
						<Section title="Reservations" entries={slots} pending={pending} onToggle={toggle} />
						<Section title="Walk-ins (paid)" entries={walkins} pending={pending} onToggle={toggle} />
					</>
				)}
			</main>
		</div>
	);
}

function Section({
	title,
	entries,
	pending,
	onToggle,
}: {
	title: string;
	entries: Entry[];
	pending: Set<string>;
	onToggle: (e: Entry) => void;
}) {
	if (entries.length === 0) return null;
	return (
		<section>
			<h2 className="mb-2 text-[14px] font-bold tracking-[0.1em] uppercase" style={{ color: "var(--ink-dark)" }}>
				{title} · {entries.length}
			</h2>
			<ul className="space-y-2.5">
				{entries.map((e) => {
					const here = e.checkedInAt !== null;
					return (
						<li
							key={e.id}
							className="flex items-center gap-3 rounded-2xl px-4 py-3"
							style={{
								background: here ? "rgba(255,250,234,0.55)" : "var(--cream-card)",
								boxShadow: "0 3px 0 rgba(15, 90, 70, 0.3)",
							}}
						>
							<div className="w-[78px] shrink-0 text-[17px] font-bold" style={{ color: "var(--red)" }}>
								{e.slot ? formatSlot(e.slot) : "Walk-in"}
							</div>
							<div className="min-w-0 flex-1">
								<div
									className="text-[17px] leading-tight font-bold break-words"
									style={{ color: "var(--ink-dark)", textDecoration: here ? "line-through" : "none" }}
								>
									{e.name}
								</div>
								<a className="text-[14px] font-medium underline" style={{ color: "var(--ink)" }} href={`tel:${e.phone}`}>
									{e.phone}
								</a>
							</div>
							<button
								type="button"
								disabled={pending.has(e.id)}
								onClick={() => onToggle(e)}
								className="shrink-0 rounded-xl px-3 text-[15px] font-bold"
								style={{
									minHeight: 48,
									minWidth: 96,
									border: here ? "2px solid var(--ink)" : "0",
									background: here ? "transparent" : "var(--red)",
									color: here ? "var(--ink)" : "var(--cream)",
									boxShadow: here ? "none" : "0 3px 0 var(--red-deep)",
								}}
							>
								{here ? "✓ Here (undo)" : "Check in"}
							</button>
						</li>
					);
				})}
			</ul>
		</section>
	);
}
