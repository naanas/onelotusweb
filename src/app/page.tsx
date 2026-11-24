import { ClientForm } from "@/components/ClientForm";
import { Hero } from "@/components/Hero";

export default function Home() {
  return (
    <>
      <Hero
        chips
        title="Booking Terapi"
        lead="One Lotus Personal Therapy. Isi data, pilih layanan, lalu pilih tanggal & jam yang masih kosong."
      />
      <main className="wrap">
        <ClientForm />
      </main>
    </>
  );
}
