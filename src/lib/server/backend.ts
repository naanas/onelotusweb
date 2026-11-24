import "server-only";

import type { NextRequest } from "next/server";

/**
 * Jembatan ke One Lotus API (Go). Browser hanya bicara ke domain web ini (`/api/form/*`);
 * server Next.js meneruskan ke endpoint publik `/v1/public/booking-form/*`, jadi backend tidak perlu membuka CORS.
 */
export const API_URL = (process.env.API_URL ?? "https://backendonelotusmobile.onrender.com").replace(/\/$/, "");

/** IP asli pengunjung (batas kirim form per IP di server) + user agent untuk catatan persetujuan. */
export function forwardHeaders(req: NextRequest): Record<string, string> {
  const h: Record<string, string> = { Accept: "application/json" };
  const ip = (req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "").split(",")[0].trim();
  if (ip) h["X-Forwarded-For"] = ip;
  const ua = req.headers.get("user-agent");
  if (ua) h["User-Agent"] = ua;
  return h;
}

export function errorResponse(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}
