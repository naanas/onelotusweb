import type { NextRequest } from "next/server";

import { API_URL, errorResponse, forwardHeaders } from "@/lib/server/backend";

/**
 * Proxy ke `/v1/public/booking-form[/...]`. Hanya sub-path yang dikenal yang diteruskan,
 * supaya rute ini tidak bisa dipakai untuk memanggil endpoint lain di backend.
 */
const allowed = [
  /^$/,
  /^products$/,
  /^slots$/,
  /^availability$/,
  /^payment-channels$/,
  /^uploads$/,
  /^invoices\/[0-9a-f-]{36}$/,
  /^invoices\/[0-9a-f-]{36}\/pay$/,
];

const MAX_UPLOAD = 8 << 20;

async function forward(req: NextRequest, ctx: RouteContext<"/api/form/[[...path]]">) {
  const { path = [] } = await ctx.params;
  const sub = path.join("/");
  if (!allowed.some((r) => r.test(sub))) return errorResponse(404, "not_found", "Alamat tidak dikenal.");

  const url = new URL(`${API_URL}/v1/public/booking-form${sub ? `/${sub}` : ""}`);
  req.nextUrl.searchParams.forEach((v, k) => url.searchParams.set(k, v));
  const headers = forwardHeaders(req);
  let body: string | ArrayBuffer | undefined;
  if (req.method === "POST" && sub === "uploads") {
    // File rontgen: diteruskan apa adanya (dienkripsi di backend sebelum disimpan).
    const len = Number(req.headers.get("content-length") ?? 0);
    if (len > MAX_UPLOAD) return errorResponse(413, "too_large", "Ukuran file maksimal 8 MB.");
    body = await req.arrayBuffer();
    if (body.byteLength > MAX_UPLOAD) return errorResponse(413, "too_large", "Ukuran file maksimal 8 MB.");
    headers["Content-Type"] = req.headers.get("content-type") ?? "application/octet-stream";
  } else if (req.method === "POST") {
    body = await req.text();
    headers["Content-Type"] = "application/json";
  }
  try {
    const r = await fetch(url, { method: req.method, headers, body, cache: "no-store" });
    return new Response(await r.text(), {
      status: r.status,
      headers: { "Content-Type": r.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return errorResponse(503, "unavailable", "Server klinik sedang tidak bisa dihubungi. Coba beberapa saat lagi.");
  }
}

export const GET = forward;
export const POST = forward;
