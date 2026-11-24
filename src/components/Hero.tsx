import { ChatCircleDots, DeviceMobileSlash, Timer } from "@phosphor-icons/react/dist/ssr";

/** Kepala halaman (warna & kelopak lotus sama dengan aplikasi). */
export function Hero({ title, lead, chips = false }: { title: string; lead: string; chips?: boolean }) {
  return (
    <header className="hero">
      <span className="hero-petal a" aria-hidden="true" />
      <span className="hero-petal b" aria-hidden="true" />
      <div className="hero-in">
        <span className="brand">
          <i aria-hidden="true" /> One Lotus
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
  );
}
