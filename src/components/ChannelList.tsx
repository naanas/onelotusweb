"use client";

import { useEffect, useState } from "react";

import { api, ApiError, type Channel } from "@/lib/api";
import { rupiah } from "@/lib/format";

const groups: { method: Channel["method"]; title: string }[] = [
  { method: "qris", title: "QRIS (semua aplikasi bank & e-wallet)" },
  { method: "va", title: "Transfer Virtual Account" },
  { method: "ewallet", title: "E-wallet" },
];

/** Logo kanal: dari Dupay bila ada, selain itu logo lokal (sama dengan aplikasi). */
function logo(c: Channel): string | null {
  if (c.logo) return c.logo;
  const k = c.method === "qris" ? "qris" : (c.va_bank ?? c.ewallet ?? "");
  return k ? `/pay/${k}.svg` : null;
}

/** Pilihan metode bayar + biaya admin dari Dupay untuk nominal [amount]. */
export function ChannelList({
  amount,
  value,
  onChange,
}: {
  amount: number;
  value: Channel | null;
  onChange: (c: Channel) => void;
}) {
  const [gen, setGen] = useState(0);
  const [res, setRes] = useState<{ key: string; list?: Channel[]; err?: string } | null>(null);
  const key = `${amount}|${gen}`;
  const list = res?.key === key ? (res.list ?? null) : null;
  const err = res?.key === key ? (res.err ?? null) : null;

  useEffect(() => {
    let live = true;
    api
      .channels(amount)
      .then((l) => live && setRes({ key, list: l }))
      .catch((e: ApiError) => live && setRes({ key, err: e.message }));
    return () => {
      live = false;
    };
  }, [amount, key]);

  // Nominal berubah → kanal terpilih dihitung ulang (biaya admin baru).
  useEffect(() => {
    if (!list || !value) return;
    const same = list.find((c) => c.code === value.code);
    if (same && (same.total !== value.total || same.fee !== value.fee)) onChange(same);
  }, [list, value, onChange]);

  if (err) {
    return (
      <div className="note crit">
        <span style={{ flex: 1 }}>{err}</span>
        <button type="button" className="link" onClick={() => setGen((g) => g + 1)}>
          Coba lagi
        </button>
      </div>
    );
  }
  if (!list) {
    return (
      <>
        {[0, 1, 2].map((i) => (
          <div key={i} className="skel" style={{ height: 68, marginBottom: 10 }} />
        ))}
      </>
    );
  }
  if (list.length === 0) return <p className="muted">Pembayaran online belum tersedia. Silakan hubungi klinik.</p>;

  return (
    <div role="radiogroup" aria-label="Metode pembayaran">
      {groups.map((g) => {
        const items = list.filter((c) => c.method === g.method);
        if (!items.length) return null;
        return (
          <div key={g.method} style={{ marginBottom: 14 }}>
            <p className="hint" style={{ margin: "0 0 8px", fontWeight: 700 }}>
              {g.title}
            </p>
            {items.map((c) => {
              const src = logo(c);
              return (
                <button
                  key={c.code}
                  type="button"
                  role="radio"
                  aria-checked={value?.code === c.code}
                  className="opt"
                  disabled={!c.available}
                  onClick={() => onChange(c)}
                >
                  <span className="radio" />
                  <span
                    style={{
                      width: 52,
                      height: 34,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flex: "none",
                    }}
                  >
                    {src ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={src} alt="" style={{ maxWidth: 52, maxHeight: 30, objectFit: "contain" }} />
                    ) : null}
                  </span>
                  <span style={{ flex: 1 }}>
                    <b>{c.label}</b>
                    <br />
                    <span className="muted" style={{ fontSize: "0.88rem" }}>
                      {!c.available ? "Tidak tersedia untuk nominal ini" : c.fee ? `Biaya admin ${rupiah(c.fee)}` : "Tanpa biaya admin"}
                    </span>
                  </span>
                  <span className="price">{rupiah(c.total || amount)}</span>
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
