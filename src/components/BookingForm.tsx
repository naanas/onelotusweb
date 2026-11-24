"use client";

import {
  Bandaids,
  CalendarCheck,
  CalendarDots,
  CheckCircle,
  ClockCountdown,
  CreditCard,
  MapPin,
  PaperPlaneTilt,
  ShieldCheck,
  UserCircle,
  WarningCircle,
} from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { api, ApiError, type Branch, type Channel, type FormInfo, type Product, type Slot } from "@/lib/api";
import { dateLong, dayKey, rupiah, time } from "@/lib/format";
import { Calendar } from "./Calendar";
import { TimeGroups } from "./TimeGroups";
import { XrayUpload, type XrayFile } from "./XrayUpload";
import { ChannelList } from "./ChannelList";

/** Isian data diri & keluhan = Google Form lama (Laravel `saveForm`). */
type Fields = {
  name: string;
  birth_place: string;
  birth_date: string;
  gender: "" | "male" | "female";
  phone: string;
  address: string;
  occupation: string;
  hobby: string;
  height_cm: string;
  weight_kg: string;
  complaint: string;
  cause: string;
  since: string;
  xray: "" | "ada" | "tidak";
  note: string;
};

const empty: Fields = {
  name: "",
  birth_place: "",
  birth_date: "",
  gender: "",
  phone: "",
  address: "",
  occupation: "",
  hobby: "",
  height_cm: "",
  weight_kg: "",
  complaint: "",
  cause: "",
  since: "",
  xray: "",
  note: "",
};

const causes = ["Olahraga", "Jatuh", "Kerja / posisi duduk", "Kecelakaan", "Tidak tahu"];
const DRAFT_KEY = "ol-form-draft-v1";

/** Urutan tampil galat: isian paling atas dulu (layar digulir ke sana). */
const order = [
  "name",
  "birth_place",
  "birth_date",
  "gender",
  "phone",
  "address",
  "height_cm",
  "weight_kg",
  "complaint",
  "files",
  "branch_id",
  "service_id",
  "start",
  "method",
  "consent",
];

function readDraft(): Partial<Fields> {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function saveDraft(f: Fields) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(f));
  } catch {
    /* mode privat: draf tidak disimpan */
  }
}

function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* abaikan */
  }
}

/** Hasil muat per kunci: data lama tidak tampil untuk pilihan baru (kunci berbeda = sedang memuat). */
type Keyed<T> = { key: string; data: T; error?: string };

export function BookingForm() {
  const router = useRouter();
  const [info, setInfo] = useState<FormInfo | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [infoGen, setInfoGen] = useState(0);
  const [f, setF] = useState<Fields>(() => ({ ...empty, ...readDraft() }));
  const [pickedBranch, setBranchId] = useState("");
  const [productsFor, setProductsFor] = useState<Keyed<Product[]> | null>(null);
  const [pickedService, setServiceId] = useState("");
  const [day, setDay] = useState("");
  const [slotsFor, setSlotsFor] = useState<Keyed<Slot[]> | null>(null);
  const [pickedStart, setStart] = useState("");
  const [channel, setChannel] = useState<Channel | null>(null);
  const [consent, setConsent] = useState(false);
  const [xrays, setXrays] = useState<XrayFile[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ start: string; service: string } | null>(null);
  const hp = useRef<HTMLInputElement>(null);
  const [slotGen, setSlotGen] = useState(0);

  useEffect(() => {
    let live = true;
    api
      .info()
      .then((i) => {
        if (!live) return;
        setInfo(i);
        setLoadErr(null);
      })
      .catch((e: ApiError) => live && setLoadErr(e.message));
    return () => {
      live = false;
    };
  }, [infoGen]);

  useEffect(() => saveDraft(f), [f]);

  // Pilihan yang tidak lagi berlaku (ganti cabang/layanan/tanggal) otomatis kosong.
  const branchId = info?.branches.some((b) => b.id === pickedBranch) ? pickedBranch : (info?.branches[0]?.id ?? "");
  const products = productsFor?.key === branchId ? productsFor.data : null;
  const serviceId = products?.some((p) => p.id === pickedService) ? pickedService : "";
  const slotKey = branchId && serviceId && day ? `${branchId}|${serviceId}|${day}|${slotGen}` : "";
  const slots = slotsFor?.key === slotKey ? slotsFor.data : null;
  const slotErr = slotsFor?.key === slotKey ? slotsFor.error : undefined;
  const start = slots?.some((x) => x.start === pickedStart && x.available) ? pickedStart : "";

  useEffect(() => {
    if (!branchId) return;
    let live = true;
    api
      .products(branchId)
      .then((d) => live && setProductsFor({ key: branchId, data: d }))
      .catch(() => live && setProductsFor({ key: branchId, data: [] }));
    return () => {
      live = false;
    };
  }, [branchId]);

  useEffect(() => {
    if (!slotKey) return;
    const [b, sv, d] = slotKey.split("|");
    let live = true;
    api
      .slots(b, sv, d)
      .then((x) => live && setSlotsFor({ key: slotKey, data: x }))
      .catch((e: ApiError) => live && setSlotsFor({ key: slotKey, data: [], error: e.message }));
    return () => {
      live = false;
    };
  }, [slotKey]);

  const product = useMemo(() => products?.find((p) => p.id === serviceId) ?? null, [products, serviceId]);
  const branch: Branch | undefined = info?.branches.find((b) => b.id === branchId);
  const payOnline = info?.payment_enabled ?? false;
  const drop = (k: string) =>
    setErrors((e) => {
      if (!(k in e)) return e;
      const n = { ...e };
      delete n[k];
      return n;
    });

  const set = <K extends keyof Fields>(k: K, v: Fields[K]) => {
    setF((p) => ({ ...p, [k]: v }));
    drop(k);
  };

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (f.name.trim().length < 2) e.name = "Isi nama lengkap.";
    if (!f.birth_date) e.birth_date = "Isi tanggal lahir.";
    if (!f.gender) e.gender = "Pilih jenis kelamin.";
    if (f.phone.replace(/\D/g, "").length < 9) e.phone = "Isi nomor HP / WhatsApp yang aktif.";
    if (f.height_cm && !/^\d{2,3}$/.test(f.height_cm)) e.height_cm = "Tulis angka saja, mis. 165.";
    if (f.weight_kg && !/^\d{1,3}([.,]\d)?$/.test(f.weight_kg)) e.weight_kg = "Tulis angka saja, mis. 60.";
    if (f.complaint.trim().length < 3) e.complaint = "Ceritakan singkat keluhan Anda.";
    if (!branchId) e.branch_id = "Pilih cabang.";
    if (!serviceId) e.service_id = "Pilih layanan.";
    if (!day) e.start = "Pilih tanggal terapi.";
    else if (!start) e.start = "Pilih jam terapi.";
    if (payOnline && !channel) e.method = "Pilih metode pembayaran.";
    if (xrays.some((x) => x.status === "processing" || x.status === "uploading")) e.files = "Tunggu sampai file rontgen selesai diunggah.";
    if (!consent) e.consent = "Centang persetujuan untuk melanjutkan.";
    return e;
  }

  function showErrors(e: Record<string, string>) {
    setErrors(e);
    const first = order.find((k) => e[k]) ?? Object.keys(e)[0];
    document.getElementById(`f-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setFormErr(null);
    const e = validate();
    if (Object.keys(e).length) return showErrors(e);
    setBusy(true);
    const opt = (v: string) => (v.trim() ? v.trim() : null);
    try {
      const r = await api.submit({
        name: f.name.trim(),
        birth_place: opt(f.birth_place),
        birth_date: f.birth_date,
        gender: f.gender,
        phone: f.phone.trim(),
        address: opt(f.address),
        occupation: opt(f.occupation),
        hobby: opt(f.hobby),
        height_cm: f.height_cm ? Number(f.height_cm) : null,
        weight_kg: f.weight_kg ? Number(f.weight_kg.replace(",", ".")) : null,
        complaint: f.complaint.trim(),
        cause: f.cause.trim(),
        since: f.since.trim(),
        xray: f.xray,
        files: f.xray !== "tidak" ? xrays.filter((x) => x.status === "done" && x.token).map((x) => x.token) : [],
        note: f.note.trim(),
        branch_id: branchId,
        service_id: serviceId,
        start,
        method: payOnline ? channel?.method : undefined,
        va_bank: payOnline ? (channel?.va_bank ?? null) : null,
        ewallet: payOnline ? (channel?.ewallet ?? null) : null,
        consent,
        policy_version: info?.policy_version || "web",
        website: hp.current?.value ?? "",
      });
      clearDraft();
      if (r.invoice && r.token) {
        router.push(`/bayar/${r.invoice.id}?t=${encodeURIComponent(r.token)}${r.pay_error ? "&gagal=1" : ""}`);
        return;
      }
      setBusy(false);
      setDone({ start: r.booking.start, service: product?.name ?? "" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const e = err as ApiError;
      setBusy(false);
      const fields: Record<string, string> = {};
      for (const [k, v] of Object.entries(e.fields ?? {})) fields[k.startsWith("consent") ? "consent" : k] = v;
      if (Object.keys(fields).length) return showErrors(fields);
      // Jam baru saja diambil orang lain → muat ulang jam kosong.
      if (e.status === 409 || e.code === "slot_taken") setSlotGen((g) => g + 1);
      setFormErr(e.message);
      document.getElementById("f-consent")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  const resetAll = () => {
    setBusy(false);
    setFormErr(null);
    setErrors({});
    setDone(null);
    setF(empty);
    setStart("");
    setDay("");
    setConsent(false);
    setXrays([]);
    setSlotGen((g) => g + 1);
  };

  if (done) {
    return (
      <section className="card result" aria-live="polite">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/il_thanks_intake.svg" alt="" width={220} height={165} />
        <span className="tag warn">
          <ClockCountdown size={16} weight="fill" /> Menunggu konfirmasi klinik
        </span>
        <h2>Booking terkirim</h2>
        <p className="muted">
          Terima kasih, {f.name.split(" ")[0] || "Bapak/Ibu"}. Permintaan jadwal Anda sudah kami terima.
        </p>
        <div className="ticket">
          <div>
            <small>Layanan</small>
            <b>{done.service}</b>
          </div>
          <div>
            <small>Jadwal</small>
            <b>
              {dateLong(done.start)}
              <br />
              pukul {time(done.start)} WIB
            </b>
          </div>
          {branch && (
            <div>
              <small>Tempat</small>
              <b>{branch.name}</b>
              {branch.address && <span className="muted">{branch.address}</span>}
            </div>
          )}
        </div>
        <p className="muted small">
          Klinik akan menghubungi nomor <b>{f.phone}</b> lewat WhatsApp untuk konfirmasi. Pembayaran dilakukan di klinik.
        </p>
        <button type="button" className="btn sec" onClick={resetAll}>
          Isi formulir lagi
        </button>
      </section>
    );
  }

  if (loadErr) {
    return (
      <section className="card result">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/il_server_error.svg" alt="" width={200} height={150} />
        <h2>Formulir belum bisa dimuat</h2>
        <p className="muted">{loadErr}</p>
        <button type="button" className="btn" onClick={() => setInfoGen((g) => g + 1)}>
          Coba lagi
        </button>
      </section>
    );
  }

  const err = (k: string) =>
    errors[k] ? (
      <span className="err" role="alert">
        <WarningCircle size={16} weight="fill" /> {errors[k]}
      </span>
    ) : null;
  const cls = (k: string) => `inp${errors[k] ? " bad" : ""}`;

  // Kemajuan per bagian (ditampilkan di ringkasan).
  const steps = [
    { id: "s1", label: "Data diri", ok: f.name.trim().length >= 2 && !!f.birth_date && !!f.gender && f.phone.replace(/\D/g, "").length >= 9 },
    { id: "s2", label: "Keluhan", ok: f.complaint.trim().length >= 3 },
    { id: "s3", label: "Layanan & jadwal", ok: !!serviceId && !!start },
    ...(payOnline ? [{ id: "s4", label: "Pembayaran", ok: !!channel }] : []),
  ];
  const doneSteps = steps.filter((x) => x.ok).length;
  const total = payOnline && channel ? channel.total : (product?.price ?? 0);
  const submitLabel = payOnline ? "Kirim & bayar" : "Kirim booking";

  const submitBtn = (id?: string) => (
    <button id={id} type="submit" form="booking" className="btn" disabled={busy || !info}>
      {busy ? (
        <>
          <span className="spin" /> Mengirim…
        </>
      ) : (
        <>
          <PaperPlaneTilt size={22} weight="fill" /> {submitLabel}
        </>
      )}
    </button>
  );

  const summaryRows = (
    <dl className="sum-list">
      <div>
        <dt>Layanan</dt>
        <dd>{product ? product.name : <span className="muted">Belum dipilih</span>}</dd>
      </div>
      <div>
        <dt>Jadwal</dt>
        <dd>
          {start ? (
            <>
              {dateLong(start)}
              <br />
              {time(start)} WIB
            </>
          ) : (
            <span className="muted">Belum dipilih</span>
          )}
        </dd>
      </div>
      {product && (
        <div>
          <dt>Harga</dt>
          <dd>{rupiah(product.price)}</dd>
        </div>
      )}
      {payOnline && channel && (
        <div>
          <dt>Biaya admin</dt>
          <dd>{channel.fee ? rupiah(channel.fee) : "Gratis"}</dd>
        </div>
      )}
      {product && (
        <div className="grand">
          <dt>{payOnline ? "Total bayar" : "Perkiraan biaya"}</dt>
          <dd>{rupiah(total)}</dd>
        </div>
      )}
    </dl>
  );

  return (
    <div className="layout">
      <form id="booking" className="form-col" onSubmit={submit} noValidate>
        {/* ---- 1. data diri ---- */}
        <section className="card" aria-labelledby="s1">
          <header className="sec-head">
            <span className="sec-ic">
              <UserCircle size={26} weight="duotone" />
            </span>
            <div>
              <h2 id="s1">Data diri</h2>
              <p>Sesuai KTP agar data Anda di klinik cocok.</p>
            </div>
          </header>

          <div className="fld" id="f-name">
            <label className="lbl" htmlFor="name">
              Nama lengkap<span className="req">*</span>
            </label>
            <input id="name" className={cls("name")} autoComplete="name" value={f.name} onChange={(e) => set("name", e.target.value)} />
            {err("name")}
          </div>

          <div className="grid2">
            <div className="fld" id="f-birth_place">
              <label className="lbl" htmlFor="birth_place">
                Tempat lahir
              </label>
              <input id="birth_place" className={cls("birth_place")} value={f.birth_place} onChange={(e) => set("birth_place", e.target.value)} />
              {err("birth_place")}
            </div>
            <div className="fld" id="f-birth_date">
              <label className="lbl" htmlFor="birth_date">
                Tanggal lahir<span className="req">*</span>
              </label>
              <input
                id="birth_date"
                type="date"
                className={cls("birth_date")}
                max={dayKey(0)}
                min="1900-01-01"
                value={f.birth_date}
                onChange={(e) => set("birth_date", e.target.value)}
              />
              {err("birth_date")}
            </div>
          </div>

          <div className="fld" id="f-gender">
            <span className="lbl" id="gender-l">
              Jenis kelamin<span className="req">*</span>
            </span>
            <div className="seg" role="radiogroup" aria-labelledby="gender-l">
              {(
                [
                  ["male", "Laki-laki"],
                  ["female", "Perempuan"],
                ] as const
              ).map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={f.gender === v} onClick={() => set("gender", v)}>
                  {l}
                </button>
              ))}
            </div>
            {err("gender")}
          </div>

          <div className="fld" id="f-phone">
            <label className="lbl" htmlFor="phone">
              Nomor HP / WhatsApp<span className="req">*</span>
            </label>
            <input
              id="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="08xx xxxx xxxx"
              className={cls("phone")}
              value={f.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
            <span className="hint">Konfirmasi jadwal dikirim ke nomor ini. Boleh nomor keluarga.</span>
            {err("phone")}
          </div>

          <details className="more" open={!!(f.address || f.occupation || f.hobby || f.height_cm || f.weight_kg) || undefined}>
            <summary>Data tambahan (opsional)</summary>
            <div className="fld" id="f-address">
              <label className="lbl" htmlFor="address">
                Alamat
              </label>
              <textarea id="address" rows={2} className={cls("address")} autoComplete="street-address" value={f.address} onChange={(e) => set("address", e.target.value)} />
              {err("address")}
            </div>
            <div className="grid2">
              <div className="fld">
                <label className="lbl" htmlFor="occupation">
                  Instansi / pekerjaan
                </label>
                <input id="occupation" className="inp" value={f.occupation} onChange={(e) => set("occupation", e.target.value)} />
              </div>
              <div className="fld">
                <label className="lbl" htmlFor="hobby">
                  Hobi / kegiatan
                </label>
                <input id="hobby" className="inp" value={f.hobby} onChange={(e) => set("hobby", e.target.value)} />
              </div>
            </div>
            <div className="grid2 keep">
              <div className="fld" id="f-height_cm">
                <label className="lbl" htmlFor="height_cm">
                  Tinggi (cm)
                </label>
                <input id="height_cm" inputMode="numeric" className={cls("height_cm")} value={f.height_cm} onChange={(e) => set("height_cm", e.target.value)} />
                {err("height_cm")}
              </div>
              <div className="fld" id="f-weight_kg">
                <label className="lbl" htmlFor="weight_kg">
                  Berat (kg)
                </label>
                <input id="weight_kg" inputMode="decimal" className={cls("weight_kg")} value={f.weight_kg} onChange={(e) => set("weight_kg", e.target.value)} />
                {err("weight_kg")}
              </div>
            </div>
          </details>
        </section>

        {/* ---- 2. keluhan ---- */}
        <section className="card" aria-labelledby="s2">
          <header className="sec-head">
            <span className="sec-ic">
              <Bandaids size={26} weight="duotone" />
            </span>
            <div>
              <h2 id="s2">Keluhan</h2>
              <p>Membantu terapis menyiapkan sesi Anda.</p>
            </div>
          </header>

          <div className="fld" id="f-complaint">
            <label className="lbl" htmlFor="complaint">
              Keluhan / cedera<span className="req">*</span>
            </label>
            <textarea
              id="complaint"
              rows={3}
              className={cls("complaint")}
              placeholder="Mis. nyeri lutut kanan saat naik tangga"
              value={f.complaint}
              onChange={(e) => set("complaint", e.target.value)}
            />
            {err("complaint")}
          </div>

          <div className="fld">
            <label className="lbl" htmlFor="cause">
              Penyebab cedera
            </label>
            <div className="chips">
              {causes.map((c) => (
                <button key={c} type="button" className="chip" aria-pressed={f.cause === c} onClick={() => set("cause", f.cause === c ? "" : c)}>
                  {c}
                </button>
              ))}
            </div>
            <input
              id="cause"
              className="inp"
              placeholder="Atau tulis sendiri"
              value={causes.includes(f.cause) ? "" : f.cause}
              onChange={(e) => set("cause", e.target.value)}
            />
          </div>

          <div className="grid2">
            <div className="fld">
              <label className="lbl" htmlFor="since">
                Sudah berapa lama?
              </label>
              <input id="since" className="inp" placeholder="Mis. 2 minggu" value={f.since} onChange={(e) => set("since", e.target.value)} />
            </div>
            <div className="fld">
              <span className="lbl" id="xray-l">
                Sudah pernah rontgen?
              </span>
              <div className="seg" role="radiogroup" aria-labelledby="xray-l">
                {(
                  [
                    ["ada", "Sudah"],
                    ["tidak", "Belum"],
                  ] as const
                ).map(([v, l]) => (
                  <button key={v} type="button" role="radio" aria-checked={f.xray === v} onClick={() => set("xray", f.xray === v ? "" : v)}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {f.xray !== "tidak" && (
            <div className="fld" id="f-files">
              <span className="lbl">
                Foto / scan hasil rontgen <span className="muted" style={{ fontWeight: 500 }}>(opsional)</span>
              </span>
              <XrayUpload
                files={xrays}
                onChange={(fn) => {
                  setXrays(fn);
                  drop("files");
                  // Mengunggah rontgen = sudah pernah rontgen.
                  if (f.xray !== "ada") set("xray", "ada");
                }}
              />
              {err("files")}
            </div>
          )}

          <div className="fld">
            <label className="lbl" htmlFor="note">
              Catatan untuk klinik
            </label>
            <input id="note" className="inp" placeholder="Opsional" value={f.note} onChange={(e) => set("note", e.target.value)} />
          </div>
        </section>

        {/* ---- 3. layanan & jadwal ---- */}
        <section className="card" aria-labelledby="s3">
          <header className="sec-head">
            <span className="sec-ic">
              <CalendarDots size={26} weight="duotone" />
            </span>
            <div>
              <h2 id="s3">Layanan & jadwal</h2>
              <p>Pilih layanan, lalu tanggal dan jam yang masih kosong.</p>
            </div>
          </header>

          {info && info.branches.length > 1 && (
            <div className="fld" id="f-branch_id">
              <label className="lbl" htmlFor="branch">
                Cabang<span className="req">*</span>
              </label>
              <select id="branch" className={cls("branch_id")} value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                {info.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              {err("branch_id")}
            </div>
          )}
          {branch && (
            <div className="place">
              <MapPin size={20} weight="duotone" />
              <span>
                <b>{branch.name}</b>
                {branch.address ? <span className="muted"> · {branch.address}</span> : null}
              </span>
            </div>
          )}

          <div className="fld" id="f-service_id">
            <span className="lbl" id="svc-l">
              Layanan<span className="req">*</span>
            </span>
            <div className="products" role="radiogroup" aria-labelledby="svc-l">
              {!info || products === null ? (
                <>
                  <div className="skel" style={{ height: 88 }} />
                  <div className="skel" style={{ height: 88 }} />
                </>
              ) : products.length === 0 ? (
                <p className="muted">Belum ada layanan yang bisa dipesan di cabang ini.</p>
              ) : (
                products.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={serviceId === p.id}
                    className="product"
                    onClick={() => {
                      if (p.id !== serviceId) setDay("");
                      setServiceId(p.id);
                      drop("service_id");
                    }}
                  >
                    <span className="radio" />
                    <span className="product-body">
                      <b>{p.name}</b>
                      <span className="muted">
                        {p.duration_min} menit{p.category ? ` · ${p.category}` : ""}
                      </span>
                    </span>
                    <span className="price">{rupiah(p.price)}</span>
                  </button>
                ))
              )}
            </div>
            {err("service_id")}
          </div>

          <div className="fld" id="f-start">
            <span className="lbl">
              Tanggal & jam<span className="req">*</span>
            </span>
            {!serviceId ? (
              <div className="empty-pick">
                <CalendarDots size={28} weight="duotone" />
                <span>Pilih layanan dulu, lalu kalender menampilkan tanggal yang masih ada jam kosong.</span>
              </div>
            ) : (
              <div className="when">
                <Calendar
                  branchId={branchId}
                  serviceId={serviceId}
                  value={day}
                  onChange={(d) => {
                    setDay(d);
                    drop("start");
                  }}
                />
                <div className="times">
                  {!day ? (
                    <p className="muted">Pilih tanggal di kalender untuk melihat jam kosong.</p>
                  ) : (
                    <>
                      <p className="times-title">{dateLong(`${day}T12:00:00+07:00`)}</p>
                      {slots === null ? (
                        <div className="slots">
                          {Array.from({ length: 6 }, (_, i) => (
                            <div key={i} className="skel" style={{ height: 52 }} />
                          ))}
                        </div>
                      ) : slotErr ? (
                        <p className="err">{slotErr}</p>
                      ) : slots.filter((x) => x.available).length === 0 ? (
                        <p className="muted">Jam di tanggal ini baru saja penuh. Pilih tanggal lain.</p>
                      ) : (
                        <TimeGroups
                          key={day}
                          slots={slots}
                          value={start}
                          onChange={(v) => {
                            setStart(v);
                            drop("start");
                          }}
                        />
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
            {err("start")}
          </div>
        </section>

        {/* ---- 4. pembayaran ---- */}
        {payOnline && (
          <section className="card" aria-labelledby="s4" id="f-method">
            <header className="sec-head">
              <span className="sec-ic">
                <CreditCard size={26} weight="duotone" />
              </span>
              <div>
                <h2 id="s4">Pembayaran</h2>
                <p>Bayar sekarang agar jadwal Anda langsung terkunci.</p>
              </div>
            </header>
            {!product ? (
              <p className="muted">Pilih layanan dulu untuk melihat total pembayaran.</p>
            ) : (
              <ChannelList
                amount={product.price}
                value={channel}
                onChange={(c) => {
                  setChannel(c);
                  drop("method");
                }}
              />
            )}
            {err("method")}
          </section>
        )}

        {/* ---- persetujuan ---- */}
        <section className="card" aria-label="Persetujuan">
          <div className="only-mobile">
            <p className="lbl" style={{ marginBottom: 6 }}>
              Ringkasan
            </p>
            {summaryRows}
          </div>
          <div className="fld" id="f-consent">
            <label className={`check${errors.consent ? " bad" : ""}`}>
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  drop("consent");
                }}
              />
              <span>
                Saya setuju data diri dan keluhan ini disimpan dan dipakai One Lotus untuk keperluan terapi, serta dihubungi lewat
                WhatsApp untuk konfirmasi jadwal.<span className="req">*</span>
              </span>
            </label>
            {err("consent")}
          </div>

          {/* Isian jebakan bot: tidak terlihat dan tidak dijangkau keyboard. */}
          <div className="hp" aria-hidden="true">
            <label>
              Website
              <input ref={hp} tabIndex={-1} autoComplete="off" name="website" />
            </label>
          </div>

          {formErr && (
            <div className="note crit" role="alert">
              <WarningCircle size={22} weight="duotone" />
              <span>{formErr}</span>
            </div>
          )}
          {Object.keys(errors).length > 0 && !formErr && (
            <div className="note warn" role="alert">
              <WarningCircle size={22} weight="duotone" />
              <span>Masih ada isian yang perlu dilengkapi (ditandai merah).</span>
            </div>
          )}
          <p className="secure">
            <ShieldCheck size={18} weight="duotone" /> Data Anda hanya dipakai klinik One Lotus.
          </p>
        </section>
      </form>

      {/* ---- ringkasan: samping (desktop) ---- */}
      <aside className="aside" aria-label="Ringkasan booking">
        <div className="card aside-card">
          <p className="aside-title">
            <CalendarCheck size={22} weight="duotone" /> Ringkasan booking
          </p>
          <ol className="progress">
            {steps.map((x) => (
              <li key={x.id} className={x.ok ? "ok" : ""}>
                <a href={`#${x.id}`}>
                  {x.ok ? <CheckCircle size={20} weight="fill" /> : <span className="pdot" />}
                  {x.label}
                </a>
              </li>
            ))}
          </ol>
          {summaryRows}
          {submitBtn()}
          <p className="hint center">
            {payOnline ? "Anda akan diarahkan ke halaman pembayaran." : "Dikonfirmasi klinik lewat WhatsApp. Bayar di klinik."}
          </p>
        </div>
      </aside>

      {/* ---- bar bawah (HP) ---- */}
      <div className="bottom-bar">
        <div className="bb-info">
          <small>
            {doneSteps}/{steps.length} bagian lengkap
          </small>
          <b>{product ? rupiah(total) : "Pilih layanan"}</b>
        </div>
        {submitBtn("f-submit")}
      </div>
    </div>
  );
}
