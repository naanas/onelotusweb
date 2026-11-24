"use client";

import { Camera, CheckCircle, FilePdf, UploadSimple, WarningCircle, X } from "@phosphor-icons/react";
import { useEffect, useRef } from "react";

import { api, ApiError } from "@/lib/api";

export const MAX_FILES = 3;
/** Batas setelah gambar diperkecil (sama dengan backend). */
const MAX_BYTES = 8 << 20;
/** Sisi terpanjang gambar setelah diperkecil: tetap terbaca jelas untuk rontgen, ukuran jauh lebih kecil. */
const MAX_SIDE = 2400;

export type XrayFile = {
  key: string;
  name: string;
  size: number;
  type: string;
  preview?: string;
  status: "processing" | "uploading" | "done" | "error";
  progress: number;
  token?: string;
  error?: string;
};

const fmtSize = (n: number) => (n >= 1 << 20 ? `${(n / (1 << 20)).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/**
 * Foto HP biasanya 3–8 MB: diperkecil di browser (maks. 2400 px, JPEG 85%) agar unggah cepat di sinyal lemah.
 * Gambar yang tidak bisa dibaca browser (mis. HEIC di Chrome) dikirim apa adanya.
 */
async function shrink(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || (file.size < 1_500_000 && file.type !== "image/heic")) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return out && out.size < file.size ? out : file;
  } catch {
    return file;
  }
}

const accepted = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"];

/** Unggah foto/scan rontgen (opsional). File dienkripsi di server sebelum disimpan. */
export function XrayUpload({ files, onChange }: { files: XrayFile[]; onChange: (f: (prev: XrayFile[]) => XrayFile[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const previews = useRef(new Set<string>());

  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const patch = (key: string, p: Partial<XrayFile>) => onChange((list) => list.map((f) => (f.key === key ? { ...f, ...p } : f)));

  async function add(list: FileList | null) {
    if (!list) return;
    const room = MAX_FILES - files.length;
    for (const file of Array.from(list).slice(0, Math.max(0, room))) {
      const key = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const isImg = file.type.startsWith("image/") && file.type !== "image/heic" && file.type !== "image/heif";
      const preview = isImg ? URL.createObjectURL(file) : undefined;
      if (preview) previews.current.add(preview);
      const type = file.type === "image/heif" ? "image/heic" : file.type || (file.name.toLowerCase().endsWith(".heic") ? "image/heic" : "");
      onChange((prev) => [...prev, { key, name: file.name, size: file.size, type, preview, status: "processing", progress: 0 }]);
      if (!accepted.includes(type)) {
        patch(key, { status: "error", error: "Format harus foto (JPG/PNG/HEIC) atau PDF." });
        continue;
      }
      const blob = await shrink(file);
      const body = blob === file && type !== file.type ? new Blob([file], { type }) : blob;
      if (body.size > MAX_BYTES) {
        patch(key, { status: "error", error: "File terlalu besar (maks. 8 MB)." });
        continue;
      }
      patch(key, { status: "uploading", size: body.size });
      try {
        const up = await api.upload(body, (p) => patch(key, { progress: p }));
        patch(key, { status: "done", progress: 100, token: up.token });
      } catch (e) {
        patch(key, { status: "error", error: (e as ApiError).message });
      }
    }
  }

  const remove = (f: XrayFile) => {
    if (f.preview) {
      URL.revokeObjectURL(f.preview);
      previews.current.delete(f.preview);
    }
    onChange((list) => list.filter((x) => x.key !== f.key));
  };

  return (
    <div className="xray">
      {files.length > 0 && (
        <ul className="xray-list">
          {files.map((f) => (
            <li key={f.key} className={`xray-item ${f.status}`}>
              <span className="xray-thumb">
                {f.preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={f.preview} alt="" />
                ) : (
                  <FilePdf size={26} weight="duotone" />
                )}
              </span>
              <span className="xray-meta">
                <b title={f.name}>{f.name}</b>
                {f.status === "error" ? (
                  <span className="err">
                    <WarningCircle size={14} weight="fill" /> {f.error}
                  </span>
                ) : f.status === "done" ? (
                  <span className="ok-text">
                    <CheckCircle size={14} weight="fill" /> Terunggah aman · {fmtSize(f.size)}
                  </span>
                ) : (
                  <>
                    <span className="hint">{f.status === "processing" ? "Menyiapkan…" : `Mengunggah… ${f.progress}%`}</span>
                    <span className="bar">
                      <i style={{ width: `${f.status === "processing" ? 4 : f.progress}%` }} />
                    </span>
                  </>
                )}
              </span>
              <button type="button" className="xray-x" onClick={() => remove(f)} aria-label={`Hapus ${f.name}`}>
                <X size={18} weight="bold" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {files.length < MAX_FILES && (
        <div className="xray-actions">
          <button type="button" className="xray-add" onClick={() => input.current?.click()}>
            <UploadSimple size={22} weight="bold" />
            <span>
              <b>Pilih file</b>
              <small>Foto atau PDF</small>
            </span>
          </button>
          <button type="button" className="xray-add cam" onClick={() => camera.current?.click()}>
            <Camera size={22} weight="bold" />
            <span>
              <b>Foto langsung</b>
              <small>Pakai kamera HP</small>
            </span>
          </button>
        </div>
      )}
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,application/pdf"
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={camera}
        type="file"
        hidden
        accept="image/*"
        capture="environment"
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />
      <p className="hint xray-note">
        Maks. {MAX_FILES} file. File dienkripsi dan hanya bisa dibuka terapis One Lotus — tidak ada tautan publik.
      </p>
    </div>
  );
}
