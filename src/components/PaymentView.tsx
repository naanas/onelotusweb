"use client";

import { ArrowSquareOut, CheckCircle, Copy, WarningCircle } from "@phosphor-icons/react";
import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useState } from "react";

import { api, ApiError, type Channel, type Invoice, type Payment } from "@/lib/api";
import { dateLong, groupDigits, rupiah, time } from "@/lib/format";
import { ChannelList } from "./ChannelList";

const ended: Record<string, string> = {
  failed: "gagal",
  expired: "kedaluwarsa",
  cancelled: "dibatalkan",
  rejected: "ditolak",
};

const isPending = (p: Payment) =>
  (p.status === "pending" || p.status === "awaiting_verification") && !(p.expires_at && new Date(p.expires_at) < new Date());

/** Percobaan bayar online terakhir (bukan potongan paket/poin). Server mengurutkan lama → baru. */
const lastAttempt = (inv: Invoice) => [...(inv.payments ?? [])].reverse().find((p) => p.method !== "package" && p.method !== "points");

function useCountdown(until?: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  if (!until) return null;
  const s = Math.max(0, Math.floor((new Date(until).getTime() - now) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function PaymentView({ id, token, payFailed }: { id: string; token: string; payFailed: boolean }) {
  const [inv, setInv] = useState<Invoice | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [channel, setChannel] = useState<Channel | null>(null);
  const [busy, setBusy] = useState(false);
  const [payErr, setPayErr] = useState<string | null>(payFailed ? "Pembayaran belum berhasil dibuat. Silakan pilih metode lagi." : null);
  const [copied, setCopied] = useState(false);

  const [gen, setGen] = useState(0);
  const load = useCallback(() => setGen((g) => g + 1), []);

  useEffect(() => {
    let live = true;
    api
      .invoice(id, token)
      .then((r) => {
        if (!live) return;
        setInv(r.invoice);
        setEnabled(r.payment_enabled);
        setErr(null);
      })
      .catch((e: ApiError) => live && setErr(e.message));
    return () => {
      live = false;
    };
  }, [id, token, gen]);

  const paid = inv?.status === "paid";
  const pending = inv?.payments?.find(isPending) ?? null;

  // Pantau hasil dari payment gateway (callback diproses server) tiap 5 detik selama menunggu.
  useEffect(() => {
    if (!inv || paid || !pending) return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [inv, paid, pending, load]);

  const countdown = useCountdown(pending?.expires_at);

  async function pay() {
    if (!channel) {
      setPayErr("Pilih metode pembayaran dulu.");
      return;
    }
    setBusy(true);
    setPayErr(null);
    try {
      const r = await api.pay(id, token, channel);
      setInv(r.invoice);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setPayErr((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* browser lama: pengguna menyalin manual */
    }
  }

  if (err && !inv) {
    return (
      <section className="card first center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/il_server_error.svg" alt="" width={180} height={135} style={{ margin: "0 auto 12px" }} />
        <h2 className="sec-title" style={{ justifyContent: "center" }}>
          Tagihan tidak dapat dibuka
        </h2>
        <p className="muted">{err}</p>
        <button type="button" className="btn" onClick={load}>
          Coba lagi
        </button>
      </section>
    );
  }
  if (!inv) {
    return (
      <section className="card first">
        <div className="skel" style={{ height: 28, width: "60%", marginBottom: 14 }} />
        <div className="skel" style={{ height: 220 }} />
      </section>
    );
  }

  const total = inv.breakdown?.total ?? 0;
  const balance = inv.breakdown?.balance ?? total;
  const session = inv.session?.date;
  const last = lastAttempt(inv);

  const summary = (
    <div style={{ marginTop: 6 }}>
      {(inv.items ?? []).map((it, i) => (
        <div className="sum" key={i}>
          <span className="muted">{it.description}</span>
          <span>{rupiah(it.amount)}</span>
        </div>
      ))}
      {session && (
        <div className="sum">
          <span className="muted">Jadwal</span>
          <b style={{ textAlign: "right" }}>
            {dateLong(session)}, {time(session)} WIB
          </b>
        </div>
      )}
      <div className="sum total">
        <span>{paid ? "Total dibayar" : "Total tagihan"}</span>
        <span>{rupiah(total)}</span>
      </div>
    </div>
  );

  if (paid) {
    return (
      <section className="card first center" aria-live="polite">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/il_success_payment.svg" alt="" width={200} height={150} style={{ margin: "0 auto 12px" }} />
        <span className="tag ok">
          <CheckCircle size={16} weight="fill" /> Lunas
        </span>
        <h2 className="sec-title" style={{ justifyContent: "center", marginTop: 10 }}>
          Pembayaran diterima
        </h2>
        <p className="muted">Terima kasih. Jadwal terapi Anda sudah terkonfirmasi. Sampai jumpa di klinik!</p>
        <div style={{ textAlign: "left" }}>{summary}</div>
      </section>
    );
  }

  return (
    <>
      {pending ? (
        <section className="card first" aria-live="polite">
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <span className="tag warn">
              <span className="spin" style={{ width: 12, height: 12, borderWidth: 2 }} /> Menunggu pembayaran
            </span>
            {countdown && (
              <span className="muted" style={{ fontSize: "0.92rem" }}>
                Berlaku <b className="mono">{countdown}</b>
              </span>
            )}
          </div>

          {pending.qr_string ? (
            <div className="center" style={{ margin: "18px 0 6px" }}>
              <p style={{ margin: "0 0 12px" }}>
                Pindai kode QR ini dengan aplikasi <b>m-banking atau e-wallet</b> apa saja.
              </p>
              <div style={{ display: "inline-block", padding: 14, background: "#fff", borderRadius: 18, boxShadow: "inset 0 0 0 1.5px var(--ln)" }}>
                <QRCodeSVG value={pending.qr_string} size={232} marginSize={1} />
              </div>
              <p className="hint" style={{ marginTop: 10 }}>
                Dari HP yang sama? Screenshot kode QR, lalu pilih &quot;upload gambar QR&quot; di aplikasi bank Anda.
              </p>
            </div>
          ) : pending.va_number ? (
            <div style={{ margin: "18px 0 6px" }}>
              <p style={{ margin: "0 0 8px" }}>
                Transfer ke nomor Virtual Account <b>{(pending.va_bank ?? "").toUpperCase()}</b> berikut:
              </p>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  background: "var(--sf2)",
                  borderRadius: 16,
                  padding: "14px 16px",
                }}
              >
                <b className="mono" style={{ fontSize: "1.35rem", letterSpacing: "0.02em" }}>
                  {groupDigits(pending.va_number)}
                </b>
                <button type="button" className="btn sec small" onClick={() => copy(pending.va_number!)}>
                  <Copy size={18} /> {copied ? "Disalin" : "Salin"}
                </button>
              </div>
              <p className="hint" style={{ marginTop: 8 }}>
                Buka m-banking / ATM → Transfer → Virtual Account. Nominal harus sama persis.
              </p>
            </div>
          ) : pending.payment_url ? (
            <div style={{ margin: "18px 0 6px" }}>
              <p style={{ margin: "0 0 12px" }}>Lanjutkan pembayaran di aplikasi e-wallet Anda.</p>
              <a className="btn" href={pending.payment_url} target="_blank" rel="noopener noreferrer">
                Buka halaman pembayaran <ArrowSquareOut size={20} weight="bold" />
              </a>
            </div>
          ) : (
            <p style={{ margin: "18px 0 6px" }}>Instruksi pembayaran sedang disiapkan…</p>
          )}

          <div className="note info" style={{ marginTop: 14, marginBottom: 6 }}>
            <span className="spin" style={{ width: 18, height: 18, flex: "none", marginTop: 2 }} />
            <span>Halaman ini otomatis berubah setelah pembayaran diterima. Jangan tutup halaman sebelum selesai.</span>
          </div>
          {summary}
        </section>
      ) : (
        <section className="card first">
          {last && ended[last.status] ? (
            <div className="note crit" role="alert">
              <WarningCircle size={22} weight="duotone" style={{ flex: "none" }} />
              <span>
                Pembayaran sebelumnya {ended[last.status]}. Tidak ada dana yang terpotong — silakan pilih metode lagi.
              </span>
            </div>
          ) : last && last.status === "pending" ? (
            <div className="note warn" role="alert">
              <WarningCircle size={22} weight="duotone" style={{ flex: "none" }} />
              <span>Waktu pembayaran sudah habis. Silakan buat pembayaran baru.</span>
            </div>
          ) : null}
          <h2 className="sec-title">Pilih metode pembayaran</h2>
          {summary}
        </section>
      )}

      {!pending && enabled && (
        <section className="card">
          <ChannelList amount={balance} value={channel} onChange={setChannel} />
          {payErr && (
            <div className="note crit" role="alert">
              <WarningCircle size={22} weight="duotone" style={{ flex: "none" }} />
              <span>{payErr}</span>
            </div>
          )}
          <button type="button" className="btn" disabled={busy} onClick={pay}>
            {busy ? (
              <>
                <span className="spin" /> Menyiapkan pembayaran…
              </>
            ) : (
              <>Bayar {rupiah(channel?.total || balance)}</>
            )}
          </button>
        </section>
      )}
      {!pending && !enabled && (
        <div className="note info">
          <span>Pembayaran online sedang tidak aktif. Silakan selesaikan pembayaran di klinik.</span>
        </div>
      )}
      {pending && (
        <p className="hint center">
          Ingin ganti metode? Tunggu sampai waktu pembayaran habis, lalu pilih metode lain di halaman ini.
        </p>
      )}
    </>
  );
}
