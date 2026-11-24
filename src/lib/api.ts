/** Klien formulir (browser) → `/api/form/*` (diteruskan server ke One Lotus API). */

export type Branch = { id: string; name: string; address: string };
export type Product = { id: string; name: string; category?: string | null; duration_min: number; price: number };
export type Slot = { start: string; end: string; available: boolean };
export type Uploaded = { id: string; token: string; mime: string; size: number };
export type DayAvailability = { date: string; available: number };
export type FormInfo = { payment_enabled: boolean; branches: Branch[]; policy_version: string };

export type Channel = {
  method: "qris" | "va" | "ewallet";
  code: string;
  label: string;
  va_bank?: string;
  ewallet?: string;
  logo?: string;
  fee: number;
  total: number;
  available: boolean;
};

export type Payment = {
  id: string;
  method: string;
  amount: number;
  status: string;
  qr_string?: string | null;
  va_bank?: string | null;
  va_number?: string | null;
  payment_url?: string | null;
  expires_at?: string | null;
};

export type Invoice = {
  id: string;
  number?: string | null;
  status: string;
  items?: { description: string; amount: number }[];
  payments?: Payment[];
  breakdown?: { total?: number; paid?: number; balance?: number };
  session?: { date?: string | null } | null;
};

export type SubmitResult = {
  booking: { id: string; status: string; start: string };
  invoice?: Invoice;
  payment?: Payment;
  pay_error?: string;
  token?: string;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/form${path}`, { ...init, cache: "no-store" });
  } catch {
    throw new ApiError(0, "offline", "Koneksi internet terputus. Periksa sinyal lalu coba lagi.");
  }
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = body?.error ?? {};
    throw new ApiError(r.status, e.code ?? "error", e.message ?? "Terjadi kesalahan. Coba lagi.", e.fields ?? {});
  }
  return body.data as T;
}

const q = (p: Record<string, string>) => `?${new URLSearchParams(p)}`;
const post = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const api = {
  info: () => call<FormInfo>(""),
  products: (branchId: string) => call<Product[]>(`/products${q({ branch_id: branchId })}`),
  slots: (branchId: string, serviceId: string, date: string) =>
    call<Slot[]>(`/slots${q({ branch_id: branchId, service_id: serviceId, date })}`),
  availability: (branchId: string, serviceId: string, from: string, to: string) =>
    call<{ days: DayAvailability[]; max_days_ahead: number }>(
      `/availability${q({ branch_id: branchId, service_id: serviceId, from, to })}`,
    ),
  channels: (amount: number) => call<Channel[]>(`/payment-channels${q({ amount: String(amount) })}`),
  /** Unggah satu file rontgen (isi mentah). Progres lewat XHR agar bisa ditampilkan ke pengguna. */
  upload: (file: Blob, onProgress?: (pct: number) => void) =>
    new Promise<Uploaded>((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open("POST", "/api/form/uploads");
      x.setRequestHeader("Content-Type", file.type || "application/octet-stream");
      x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
      x.onload = () => {
        let body: { data?: Uploaded; error?: { code?: string; message?: string; fields?: Record<string, string> } } = {};
        try {
          body = JSON.parse(x.responseText);
        } catch {
          /* balasan bukan JSON */
        }
        if (x.status >= 200 && x.status < 300 && body.data) return resolve(body.data);
        const e = body.error ?? {};
        reject(new ApiError(x.status, e.code ?? "error", e.fields?.file ?? e.message ?? "File gagal diunggah. Coba lagi."));
      };
      x.onerror = () => reject(new ApiError(0, "offline", "Koneksi terputus saat mengunggah. Coba lagi."));
      x.send(file);
    }),
  submit: (body: Record<string, unknown>) => call<SubmitResult>("", post(body)),
  invoice: (id: string, token: string) =>
    call<{ invoice: Invoice; payment_enabled: boolean }>(`/invoices/${id}${q({ token })}`),
  pay: (id: string, token: string, ch: Channel) =>
    call<{ payment: Payment; invoice: Invoice }>(
      `/invoices/${id}/pay`,
      post({ token, method: ch.method, va_bank: ch.va_bank ?? null, ewallet: ch.ewallet ?? null }),
    ),
};
