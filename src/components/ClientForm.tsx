"use client";

import dynamic from "next/dynamic";

/** Formulir dirender di browser saja: draf isian dibaca dari localStorage saat pertama tampil. */
export const ClientForm = dynamic(() => import("./BookingForm").then((m) => m.BookingForm), {
  ssr: false,
  loading: () => (
    <section className="card first" aria-busy="true">
      <div className="skel" style={{ height: 22, width: "70%", marginBottom: 12 }} />
      <div className="skel" style={{ height: 56, marginBottom: 12 }} />
      <div className="skel" style={{ height: 56, marginBottom: 12 }} />
      <div className="skel" style={{ height: 56 }} />
    </section>
  ),
});
