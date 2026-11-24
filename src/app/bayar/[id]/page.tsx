import { PaymentView } from "@/components/PaymentView";

export const metadata = { title: "Pembayaran · One Lotus", robots: { index: false } };

export default async function BayarPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string; gagal?: string }>;
}) {
  const { id } = await params;
  const { t = "", gagal } = await searchParams;
  return (
    <>
      <header className="hero">
        <div className="hero-in">
          <span className="logo">
            <i aria-hidden="true" /> One Lotus
          </span>
          <h1>Pembayaran</h1>
          <p>Selesaikan pembayaran agar jadwal terapi Anda tetap terkunci.</p>
        </div>
      </header>
      <main className="wrap lift">
        <PaymentView id={id} token={t} payFailed={gagal === "1"} />
      </main>
    </>
  );
}
