import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import "./globals.css";

const jakarta = localFont({
  variable: "--font-jakarta",
  display: "swap",
  src: [
    { path: "../fonts/PlusJakartaSans-400.ttf", weight: "400" },
    { path: "../fonts/PlusJakartaSans-500.ttf", weight: "500" },
    { path: "../fonts/PlusJakartaSans-600.ttf", weight: "600" },
    { path: "../fonts/PlusJakartaSans-700.ttf", weight: "700" },
    { path: "../fonts/PlusJakartaSans-800.ttf", weight: "800" },
  ],
});

const mono = localFont({
  variable: "--font-mono",
  display: "swap",
  src: [{ path: "../fonts/JetBrainsMono-700.ttf", weight: "700" }],
});

export const metadata: Metadata = {
  title: "Booking Terapi · One Lotus",
  description: "Formulir booking terapi One Lotus Personal Therapy. Isi data, pilih layanan & jadwal — tanpa perlu install aplikasi.",
  icons: { icon: "/icon.png", apple: "/icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b3b5c",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`${jakarta.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
