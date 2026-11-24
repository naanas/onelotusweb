/** Format tampilan: rupiah & tanggal/jam zona klinik (Malang, WIB). */

export const TZ = "Asia/Jakarta";

export const rupiah = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;

export const dateLong = (iso: string | Date) =>
  new Intl.DateTimeFormat("id-ID", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(
    new Date(iso),
  );

export const time = (iso: string | Date) =>
  new Intl.DateTimeFormat("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false })
    .format(new Date(iso))
    .replace(".", ":");

/** YYYY-MM-DD untuk hari ini (+ offset) di zona klinik. */
export function dayKey(offset = 0): string {
  const d = new Date(Date.now() + offset * 86_400_000);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return parts; // en-CA → 2026-11-20
}

/** Label tombol tanggal: "Sen" + "24 Nov". */
export function dayChip(key: string): { dow: string; date: string } {
  const d = new Date(`${key}T12:00:00+07:00`);
  return {
    dow: new Intl.DateTimeFormat("id-ID", { timeZone: TZ, weekday: "short" }).format(d),
    date: new Intl.DateTimeFormat("id-ID", { timeZone: TZ, day: "numeric", month: "short" }).format(d),
  };
}

/** Nomor VA dipisah per 4 digit agar mudah dibaca/diketik. */
export const groupDigits = (s: string) => s.replace(/(\d{4})(?=\d)/g, "$1 ");
