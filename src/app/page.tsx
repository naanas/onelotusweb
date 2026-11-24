import { ClientForm } from "@/components/ClientForm";

export default function Home() {
  return (
    <>
      <header className="hero">
        <div className="hero-in">
          <span className="logo">
            <i aria-hidden="true" /> One Lotus
          </span>
          <h1>Formulir Booking Terapi</h1>
          <p>One Lotus Personal Therapy · tanpa perlu install aplikasi</p>
        </div>
      </header>
      <main className="wrap lift">
        <ClientForm />
      </main>
    </>
  );
}
