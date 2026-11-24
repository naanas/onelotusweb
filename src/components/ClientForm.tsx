"use client";

import dynamic from "next/dynamic";

/** Formulir dirender di browser saja: draf isian dibaca dari localStorage saat pertama tampil. */
export const ClientForm = dynamic(() => import("./BookingForm").then((m) => m.BookingForm), {
  ssr: false,
  loading: () => (
    <div className="layout" aria-busy="true">
      <section className="card">
        <div className="skel" style={{ height: 46, width: "55%", marginBottom: 20 }} />
        <div className="skel" style={{ height: 54, marginBottom: 14 }} />
        <div className="skel" style={{ height: 54, marginBottom: 14 }} />
        <div className="skel" style={{ height: 54 }} />
      </section>
    </div>
  ),
});
