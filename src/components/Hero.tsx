"use client";

import { ChatCircleDots, DeviceMobileSlash, Timer } from "@phosphor-icons/react";
import Image from "next/image";
import { useEffect, useRef } from "react";

/**
 * Kepala halaman = header hero aplikasi mobile (OlAppHeader + OlHeroBackdrop + _LotusPainter):
 * gradasi biru tua, cahaya lembut, lotus garis tipis dengan riak air yang mekar saat tampil.
 * Saat digulir: latar parallax (½ kecepatan), lotus menguncup s.d. 45% & berputar pelan, judul memudar,
 * lalu bar ringkas muncul di atas. Tanpa animasi bila pengguna memilih "kurangi gerak".
 */

const SKY = "56, 189, 248";
const FADE_RANGE = 110; // px gulir sampai judul hilang penuh
const BAR_H = 60;

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function paintLotus(ctx: CanvasRenderingContext2D, w: number, h: number, open: number, scroll: number) {
  ctx.clearRect(0, 0, w, h);
  // Digulir → kelopak menutup sampai 45%.
  const bloom = open * (1 - 0.45 * clamp(scroll / 160, 0, 1));

  const glow = (x: number, y: number, r: number, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${SKY}, ${a})`);
    g.addColorStop(1, `rgba(${SKY}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  glow(w * 0.92, h * 0.05, Math.min(w * 0.75, 700), 0.3);
  glow(w * 0.02, h * 1.05, Math.min(w * 0.55, 520), 0.1);

  // Lotus di kanan, sedikit di bawah tengah; di layar lebar tetap dekat konten (maks. 1120px).
  const right = w > 1200 ? (w - 1120) / 2 + 1120 - 60 : w - 100;
  const len = clamp(h * 0.58, 80, 170);
  const bx = Math.max(right, w * 0.62);
  const by = h * 0.62;
  const spin = clamp(scroll / 400, 0, 1) * 0.35;

  // Riak air.
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = `rgba(255,255,255,${(0.1 - i * 0.028) * open})`;
    ctx.beginPath();
    ctx.ellipse(bx, by + len * 0.06, len * (1.1 + i * 0.55), len * (0.16 + i * 0.08), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const petal = (deg: number, length: number, width: number) => {
    const a = (deg * bloom * Math.PI) / 180;
    const l = length * (0.55 + 0.45 * bloom);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(a + spin);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-width, -l * 0.35, -width * 0.55, -l * 0.85, 0, -l);
    ctx.bezierCurveTo(width * 0.55, -l * 0.85, width, -l * 0.35, 0, 0);
    ctx.closePath();
    ctx.fillStyle = "rgba(255,255,255,0.045)";
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.stroke();
    // Urat tengah kelopak.
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.beginPath();
    ctx.moveTo(0, -l * 0.12);
    ctx.lineTo(0, -l * 0.78);
    ctx.stroke();
    ctx.restore();
  };
  for (const d of [-72, 72, -40, 40]) petal(d, len * 0.78, len * 0.3);
  for (const d of [-20, 20]) petal(d, len * 0.92, len * 0.3);
  petal(0, len, len * 0.32);

  // Titik cahaya kecil.
  ctx.fillStyle = `rgba(255,255,255,${0.22 * open})`;
  for (const [dx, dy, r] of [
    [0.58, 0.22, 1.6],
    [0.7, 0.12, 1.1],
    [0.5, 0.55, 1.0],
    [0.78, 0.4, 1.3],
  ]) {
    ctx.beginPath();
    ctx.arc(w * dx, h * dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function Hero({ title, lead, chips = false }: { title: string; lead: string; chips?: boolean }) {
  const hero = useRef<HTMLElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = hero.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!el || !cv || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let open = reduced ? 1 : 0;
    let scroll = 0;
    let frame = 0;
    const started = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = el.clientWidth;
      h = el.clientHeight;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const render = () => {
      frame = 0;
      if (!reduced && open < 1) {
        open = easeOutCubic(clamp((performance.now() - started) / 1100, 0, 1));
        frame = requestAnimationFrame(render);
      }
      scroll = reduced ? 0 : Math.max(0, window.scrollY);
      const off = Math.min(scroll, 600);
      if (backdrop.current) backdrop.current.style.transform = `translate3d(0, ${off * 0.5}px, 0)`;
      if (content.current) {
        const p = easeOut(clamp(scroll / FADE_RANGE, 0, 1));
        content.current.style.opacity = String(1 - p);
        content.current.style.transform = `translate3d(0, ${Math.min(scroll, 300) * 0.35}px, 0) scale(${1 - 0.06 * p})`;
      }
      if (bar.current) {
        // Bar mulai muncul sedikit sebelum sisa hero setinggi bar; selesai 48px kemudian.
        const start = h - BAR_H - 24;
        const c = reduced ? (window.scrollY > start ? 1 : 0) : clamp((window.scrollY - start) / 48, 0, 1);
        const e = easeOutCubic(c);
        bar.current.style.opacity = String(easeOut(c));
        bar.current.style.transform = `translate3d(0, ${-(1 - e) * BAR_H * 0.6}px, 0)`;
        bar.current.style.pointerEvents = c >= 1 ? "auto" : "none";
        bar.current.style.setProperty("--bar-shadow", String(0.22 * c));
        bar.current.style.setProperty("--bar-title", String(clamp((c - 0.35) / 0.65, 0, 1)));
      }
      paintLotus(ctx, w, h, open, scroll);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };

    resize();
    render();
    const ro = new ResizeObserver(() => {
      resize();
      schedule();
    });
    ro.observe(el);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <>
      <header className="hero" ref={hero}>
        <div className="hero-bg" ref={backdrop} aria-hidden="true">
          <canvas ref={canvas} />
        </div>
        <div className="hero-in" ref={content}>
          <span className="logo-badge">
            <Image
              src="/img/logo-onelotus.png"
              alt="One Lotus Personal Therapy — Recovery Center"
              width={720}
              height={392}
              priority
              sizes="(min-width: 640px) 200px, 160px"
            />
          </span>
          <h1>{title}</h1>
          <p className="hero-lead">{lead}</p>
          {chips && (
            <div className="hero-chips">
              <span>
                <DeviceMobileSlash size={16} weight="bold" /> Tanpa install aplikasi
              </span>
              <span>
                <Timer size={16} weight="bold" /> ± 3 menit
              </span>
              <span>
                <ChatCircleDots size={16} weight="bold" /> Konfirmasi via WhatsApp
              </span>
            </div>
          )}
        </div>
      </header>
      {/* Bar ringkas saat hero sudah tergulir (sama dengan bar compact aplikasi). */}
      <div className="hero-bar" ref={bar} aria-hidden="true">
        <div className="hero-bar-in">
          <span className="logo-badge small">
            <Image src="/img/logo-mark.png" alt="" width={226} height={194} sizes="40px" />
          </span>
          <span className="bar-name">One Lotus</span>
          <b>{title}</b>
        </div>
      </div>
    </>
  );
}
