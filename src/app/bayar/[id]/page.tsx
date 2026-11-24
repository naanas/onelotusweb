import { Hero } from "@/components/Hero";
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
      <Hero title="Pembayaran" lead="Selesaikan pembayaran agar jadwal terapi Anda tetap terkunci." />
      <main className="wrap narrow">
        <PaymentView id={id} token={t} payFailed={gagal === "1"} />
      </main>
    </>
  );
}
