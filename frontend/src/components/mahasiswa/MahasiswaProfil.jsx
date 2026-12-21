import { useState } from "react";
import { Award, CheckCircle2, Clock, PlayCircle, RefreshCw, XCircle } from "lucide-react";

const STATUS_META = {
  "Belum Mengikuti Sidang": {
    badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
    cardClass: "border-slate-200 bg-slate-50/70",
    icon: Clock,
    description:
      "Status awal, atau berkas pendaftaran & Turnitin belum lengkap / belum disetujui Admin.",
  },
  "Sedang Mengikuti Sempro": {
    badgeClass: "border-sky-200 bg-sky-100 text-sky-800",
    cardClass: "border-sky-200 bg-sky-50/60",
    icon: PlayCircle,
    description:
      "Berkas pendaftaran & Turnitin Sempro telah disetujui Admin.",
  },
  "Lulus Sidang Sempro": {
    badgeClass: "border-emerald-200 bg-emerald-100 text-emerald-800",
    cardClass: "border-emerald-200 bg-emerald-50/60",
    icon: CheckCircle2,
    description:
      "Dinyatakan lulus Seminar Proposal oleh Admin pada daftar nilai.",
  },
  "Tidak Lulus Sidang Sempro": {
    badgeClass: "border-rose-200 bg-rose-100 text-rose-800",
    cardClass: "border-rose-200 bg-rose-50/60",
    icon: XCircle,
    description:
      "Dinyatakan tidak lulus Seminar Proposal oleh Admin pada daftar nilai.",
  },
  "Sedang Mengikuti Semhas": {
    badgeClass: "border-sky-200 bg-sky-100 text-sky-800",
    cardClass: "border-sky-200 bg-sky-50/60",
    icon: PlayCircle,
    description:
      "Berkas pendaftaran & Turnitin Semhas telah disetujui Admin.",
  },
  "Lulus Semhas": {
    badgeClass: "border-emerald-200 bg-emerald-100 text-emerald-800",
    cardClass: "border-emerald-200 bg-emerald-50/60",
    icon: CheckCircle2,
    description:
      "Dinyatakan lulus Seminar Hasil oleh Admin pada daftar nilai.",
  },
  "Tidak Lulus Semhas": {
    badgeClass: "border-rose-200 bg-rose-100 text-rose-800",
    cardClass: "border-rose-200 bg-rose-50/60",
    icon: XCircle,
    description:
      "Dinyatakan tidak lulus Seminar Hasil oleh Admin pada daftar nilai.",
  },
  "Sedang Mengikuti Sidang Akhir": {
    badgeClass: "border-sky-200 bg-sky-100 text-sky-800",
    cardClass: "border-sky-200 bg-sky-50/60",
    icon: PlayCircle,
    description:
      "Berkas pendaftaran & Turnitin Sidang TA telah disetujui Admin.",
  },
  "Lulus Sidang Akhir": {
    badgeClass: "border-emerald-200 bg-emerald-100 text-emerald-800",
    cardClass: "border-emerald-200 bg-emerald-50/60",
    icon: Award,
    description:
      "Dinyatakan lulus Sidang Akhir Tugas Akhir oleh Admin pada daftar nilai.",
  },
  "Tidak Lulus Sidang Akhir": {
    badgeClass: "border-rose-200 bg-rose-100 text-rose-800",
    cardClass: "border-rose-200 bg-rose-50/60",
    icon: XCircle,
    description:
      "Dinyatakan tidak lulus Sidang Akhir oleh Admin pada daftar nilai.",
  },
  "Sedang Mengikuti Sidang Akhir Rekognisi": {
    badgeClass: "border-sky-200 bg-sky-100 text-sky-800",
    cardClass: "border-sky-200 bg-sky-50/60",
    icon: PlayCircle,
    description:
      "Bukti rekognisi Sidang TA telah disetujui Admin tanpa perlu Turnitin.",
  },
  "Lulus Sidang Akhir Rekognisi": {
    badgeClass: "border-emerald-200 bg-emerald-100 text-emerald-800",
    cardClass: "border-emerald-200 bg-emerald-50/60",
    icon: Award,
    description:
      "Dinyatakan lulus Sidang Akhir Rekognisi oleh Admin pada daftar nilai.",
  },
  "Tidak Lulus Sidang Akhir Rekognisi": {
    badgeClass: "border-rose-200 bg-rose-100 text-rose-800",
    cardClass: "border-rose-200 bg-rose-50/60",
    icon: XCircle,
    description:
      "Dinyatakan tidak lulus Sidang Akhir Rekognisi oleh Admin pada daftar nilai.",
  },
};

function getStatusMeta(statusText) {
  return STATUS_META[statusText] || STATUS_META["Belum Mengikuti Sidang"];
}

function StatusBadge({ status }) {
  const label = status || "Belum Mengikuti Sidang";
  const meta = getStatusMeta(label);
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
    >
      <Icon size={14} className="shrink-0" />
      <span>{label}</span>
    </span>
  );
}

function formatBerkasLabel(rawStatus) {
  const val = String(rawStatus || "").trim().toLowerCase();
  if (val === "approve") return { text: "Berkas Disetujui", cls: "text-emerald-700 bg-emerald-50 border-emerald-200" };
  if (val === "reject") return { text: "Berkas Ditolak / Belum Lengkap", cls: "text-amber-700 bg-amber-50 border-amber-200" };
  return { text: "Belum Mengunggah Berkas", cls: "text-slate-600 bg-slate-100 border-slate-200" };
}

function InfoBox({ label, value, className = "", light = false }) {
  return (
    <div className={`info-box ${className}`}>
      <p className="info-label">{label}</p>
      <p className={light ? "mt-2 text-base font-medium leading-relaxed text-slate-800" : "info-value"}>
        {value || "-"}
      </p>
    </div>
  );
}

export default function MahasiswaProfil({ currentUser, onRefreshProfile }) {
  const [refreshing, setRefreshing] = useState(false);

  const m = {
    nama: currentUser?.nama || "Mahasiswa",
    email: currentUser?.email || "mahasiswa@student.uns.ac.id",
    peran: currentUser?.peran || currentUser?.role || "User",
    nim: currentUser?.nim || "-",
    prodi: currentUser?.prodi || "S1 Informatika",
    angkatan: currentUser?.tahun_masuk || "2025",
    judul: currentUser?.judul || "Belum ada judul penelitian/skripsi yang diajukan.",
    statusSempro: currentUser?.status_sempro || "Belum Mengikuti Sidang",
    statusSemhas: currentUser?.status_semhas || "Belum Mengikuti Sidang",
    statusSidangTA: currentUser?.status_sidang_ta || "Belum Mengikuti Sidang",
    statusSidangTARekognisi: currentUser?.status_sidang_ta_rekognisi || "Belum Mengikuti Sidang",
    statusSekarang: currentUser?.status_sekarang || "Belum Mengikuti Sidang",
    berkasSempro: currentUser?.status_berkas_sempro || null,
    berkasSemhas: currentUser?.status_berkas_semhas || null,
    berkasSidangTA: currentUser?.status_berkas_sidang_ta || null,
    berkasSidangTARekognisi: currentUser?.status_berkas_sidang_ta_rekognisi || null,
  };

  const currentMeta = getStatusMeta(m.statusSekarang);
  const initial = m.nama ? m.nama.charAt(0).toUpperCase() : "M";

  const handleRefresh = async () => {
    if (!onRefreshProfile || refreshing) return;
    setRefreshing(true);
    try {
      await onRefreshProfile();
    } finally {
      setRefreshing(false);
    }
  };

  const stages = [
    {
      title: "Tahap 1 — Seminar Proposal (Sempro)",
      status: m.statusSempro,
      berkas: formatBerkasLabel(m.berkasSempro),
    },
    {
      title: "Tahap 2 — Seminar Hasil (Semhas)",
      status: m.statusSemhas,
      berkas: formatBerkasLabel(m.berkasSemhas),
    },
    {
      title: "Tahap 3 — Sidang Akhir (Sidang TA)",
      status: m.statusSidangTA,
      berkas: formatBerkasLabel(m.berkasSidangTA),
    },
    {
      title: "Tahap 4 — Sidang Akhir Rekognisi",
      status: m.statusSidangTARekognisi,
      berkas: formatBerkasLabel(m.berkasSidangTARekognisi),
    },
  ];

  return (
    <section className="hero-gradient min-h-[720px] rounded-[32px] px-6 pb-12 pt-12 shadow-hero sm:px-12">
      <h1 className="text-4xl font-extrabold leading-[1.15] tracking-tight text-white sm:text-[40px]">
        Selamat Datang di
        <br />
        <span className="text-amber-300">Penjadwalan TA UNS</span>
      </h1>

      <div className="mt-8 rounded-[32px] bg-white p-6 shadow-sm sm:p-8">
        {/* Identitas Mahasiswa */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-8 sm:flex-row sm:items-center">
          <div className="flex items-center gap-5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl brand-gradient text-3xl font-bold text-white shadow-sm">
              {initial}
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">{m.nama}</h2>
              <p className="text-[15px] text-slate-500">{m.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-md bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700">
                  Peran: {m.peran}
                </span>
                <StatusBadge status={m.statusSekarang} />
              </div>
            </div>
          </div>

          {onRefreshProfile && (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-60 sm:self-auto"
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              <span>{refreshing ? "Memperbarui..." : "Segarkan Status"}</span>
            </button>
          )}
        </div>

        {/* Detail Akademik */}
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <InfoBox label="NIM (Nomor Induk Mahasiswa)" value={m.nim} />
          <InfoBox label="Program Studi" value={m.prodi} />
          <InfoBox label="Tahun Masuk / Angkatan" value={m.angkatan} />

          {/* Status Sidang Sekarang */}
          <div className="info-box">
            <p className="info-label">Status Sidang Sekarang</p>
            <div className="mt-2.5">
              <StatusBadge status={m.statusSekarang} />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              {currentMeta.description}
            </p>
          </div>

          <InfoBox
            label="Judul Penelitian / Skripsi"
            value={m.judul}
            light
            className="md:col-span-2"
          />
        </div>

        {/* Rincian Status Per Tahap */}
        <div className="mt-6 border-t border-slate-100 pt-6">
          <p className="info-label mb-3">Rincian Status Per Tahap Sidang</p>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {stages.map((stage) => {
              const meta = getStatusMeta(stage.status);
              return (
                <div
                  key={stage.title}
                  className={`rounded-2xl border p-4 transition-colors ${meta.cardClass}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                      {stage.title}
                    </h3>
                    <span
                      className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${stage.berkas.cls}`}
                    >
                      {stage.berkas.text}
                    </span>
                  </div>
                  <div className="mt-2.5">
                    <StatusBadge status={stage.status} />
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {meta.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
