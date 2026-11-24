"use client";

import { CaretDown, Moon, Sun, SunHorizon } from "@phosphor-icons/react";
import { useState } from "react";

import type { Slot } from "@/lib/api";
import { time } from "@/lib/format";

/** Pembagian waktu (WIB): pagi < 11.00, siang 11.00–14.59, sore ≥ 15.00. */
const parts = [
  { id: "pagi", label: "Pagi", range: "sebelum 11.00", Icon: SunHorizon, from: 0, to: 11 },
  { id: "siang", label: "Siang", range: "11.00 – 15.00", Icon: Sun, from: 11, to: 15 },
  { id: "sore", label: "Sore", range: "setelah 15.00", Icon: Moon, from: 15, to: 24 },
] as const;

const hourOf = (iso: string) => Number(time(iso).slice(0, 2));

/**
 * Jam kosong dikelompokkan Pagi / Siang / Sore; tiap kelompok bisa dibuka-tutup.
 * Awalnya terbuka: kelompok jam yang dipilih, atau kelompok pertama yang punya jam kosong.
 */
export function TimeGroups({ slots, value, onChange }: { slots: Slot[]; value: string; onChange: (start: string) => void }) {
  const groups = parts
    .map((p) => ({ ...p, items: slots.filter((s) => s.available && hourOf(s.start) >= p.from && hourOf(s.start) < p.to) }))
    .filter((g) => g.items.length > 0);
  const initial = groups.find((g) => g.items.some((s) => s.start === value))?.id ?? groups[0]?.id;
  const [open, setOpen] = useState<Record<string, boolean>>(() => (initial ? { [initial]: true } : {}));

  return (
    <div className="tgroups">
      {groups.map((g) => {
        const isOpen = !!open[g.id];
        const picked = g.items.find((s) => s.start === value);
        return (
          <div key={g.id} className={`tgroup${isOpen ? " open" : ""}`}>
            <button
              type="button"
              className="tgroup-head"
              aria-expanded={isOpen}
              aria-controls={`tg-${g.id}`}
              onClick={() => setOpen((o) => ({ ...o, [g.id]: !o[g.id] }))}
            >
              <span className="tgroup-ic">
                <g.Icon size={22} weight="duotone" />
              </span>
              <span className="tgroup-text">
                <b>{g.label}</b>
                <small>
                  {g.range} · {g.items.length} jam kosong
                </small>
              </span>
              {picked && !isOpen && <span className="tag mono">{time(picked.start)}</span>}
              <CaretDown size={20} weight="bold" className="tgroup-caret" />
            </button>
            {isOpen && (
              <div className="slots tgroup-body" id={`tg-${g.id}`} role="group" aria-label={`Jam ${g.label.toLowerCase()}`}>
                {g.items.map((x) => (
                  <button key={x.start} type="button" className="slot mono" aria-pressed={value === x.start} onClick={() => onChange(x.start)}>
                    {time(x.start)}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
