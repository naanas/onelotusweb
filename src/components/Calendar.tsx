"use client";

import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";

import { api, ApiError } from "@/lib/api";
import { dayKey } from "@/lib/format";

const WEEK = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

/** Hitung tanggal kalender di UTC (tanpa jam) agar tidak bergeser oleh zona waktu perangkat. */
const ymd = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const parts = (k: string) => k.split("-").map(Number) as [number, number, number];

/**
 * Kalender pilih tanggal: ketersediaan jam dicek dulu untuk sebulan penuh, tanggal penuh / klinik tutup
 * dinonaktifkan. Batas: hari ini … hari ini + maxAhead.
 */
export function Calendar({
  branchId,
  serviceId,
  value,
  onChange,
  maxAhead = 60,
}: {
  branchId: string;
  serviceId: string;
  value: string;
  onChange: (date: string) => void;
  maxAhead?: number;
}) {
  const today = dayKey(0);
  const last = dayKey(maxAhead);
  const [ty, tm] = parts(today);
  const [view, setView] = useState<[number, number]>(() => {
    if (value) {
      const [y, m] = parts(value);
      return [y, m - 1];
    }
    return [ty, tm - 1];
  });
  const [year, month] = view;
  const from = ymd(year, month, 1);
  const to = ymd(year, month + 1, 0);
  const key = `${branchId}|${serviceId}|${from}`;
  const [res, setRes] = useState<{ key: string; map?: Record<string, number>; err?: string } | null>(null);
  const [gen, setGen] = useState(0);
  const map = res?.key === `${key}|${gen}` ? res.map : undefined;
  const err = res?.key === `${key}|${gen}` ? res.err : undefined;

  useEffect(() => {
    let live = true;
    const k = `${key}|${gen}`;
    api
      .availability(branchId, serviceId, from, to)
      .then((r) => live && setRes({ key: k, map: Object.fromEntries(r.days.map((d) => [d.date, d.available])) }))
      .catch((e: ApiError) => live && setRes({ key: k, err: e.message }));
    return () => {
      live = false;
    };
  }, [branchId, serviceId, from, to, key, gen]);

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(year, month, 1)).getUTCDay(); // 0 = Minggu
    const lead = (first + 6) % 7; // minggu dimulai Senin
    const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return [...Array.from({ length: lead }, () => null), ...Array.from({ length: count }, (_, i) => ymd(year, month, i + 1))];
  }, [year, month]);

  const [ly, lm] = parts(last);
  const canPrev = year > ty || (year === ty && month > tm - 1);
  const canNext = year < ly || (year === ly && month < lm - 1);
  const shift = (d: number) => setView(([y, m]) => (m + d < 0 ? [y - 1, 11] : m + d > 11 ? [y + 1, 0] : [y, m + d]));
  const anyOpen = map ? Object.values(map).some((n) => n > 0) : true;

  return (
    <div className="cal">
      <div className="cal-head">
        <button type="button" className="cal-nav" onClick={() => shift(-1)} disabled={!canPrev} aria-label="Bulan sebelumnya">
          <CaretLeft size={20} weight="bold" />
        </button>
        <b aria-live="polite">
          {MONTHS[month]} {year}
        </b>
        <button type="button" className="cal-nav" onClick={() => shift(1)} disabled={!canNext} aria-label="Bulan berikutnya">
          <CaretRight size={20} weight="bold" />
        </button>
      </div>
      <div className="cal-grid" role="grid" aria-label="Pilih tanggal">
        {WEEK.map((w) => (
          <span key={w} className="cal-dow" aria-hidden="true">
            {w}
          </span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={`x${i}`} />;
          const out = d < today || d > last;
          const n = map?.[d];
          const loading = !out && !map && !err;
          const full = !out && map !== undefined && !n;
          const disabled = out || loading || full || !!err;
          const label = out ? "" : loading ? "" : full ? "Penuh" : n ? `${n} jam` : "";
          return (
            <button
              key={d}
              type="button"
              role="gridcell"
              className={`cal-day${d === today ? " today" : ""}${loading ? " loading" : ""}${full ? " full" : ""}`}
              aria-selected={value === d}
              aria-label={`${Number(d.slice(8))} ${MONTHS[month]}${full ? ", penuh" : n ? `, ${n} jam kosong` : ""}`}
              disabled={disabled}
              onClick={() => onChange(d)}
            >
              <span className="cal-num">{Number(d.slice(8))}</span>
              <small>{label}</small>
            </button>
          );
        })}
      </div>
      {err ? (
        <p className="err" style={{ marginTop: 10 }}>
          {err}{" "}
          <button type="button" className="link" onClick={() => setGen((g) => g + 1)}>
            Coba lagi
          </button>
        </p>
      ) : !anyOpen ? (
        <p className="hint" style={{ marginTop: 10 }}>
          Tidak ada jadwal kosong di bulan ini{canNext ? " — coba bulan berikutnya." : "."}
        </p>
      ) : (
        <div className="cal-legend">
          <span>
            <i className="dot ok" /> Ada jam kosong
          </span>
          <span>
            <i className="dot off" /> Penuh / tutup
          </span>
        </div>
      )}
    </div>
  );
}
