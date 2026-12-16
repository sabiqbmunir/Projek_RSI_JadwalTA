import { useCallback, useEffect, useState } from "react";
import { jadwalRekognisiApi } from "../api/jadwalRekognisi.js";

/** "2026-12-21" -> "Sen, 21 Des 2026" (tanpa pergeseran zona waktu). */
export function formatHari(value) {
  if (!value) return "-";
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

const STATUS_CLASS = {
  "Belum Dijadwalkan": "border-slate-200 bg-slate-100 text-slate-600",
  "Belum Dimulai": "border-sky-200 bg-sky-50 text-sky-800",
  Berjalan: "border-amber-200 bg-amber-50 text-amber-800",
  Terlambat: "border-red-200 bg-red-50 text-red-700",
  "Sudah Dinilai": "border-violet-200 bg-violet-50 text-violet-800",
  Selesai: "border-emerald-200 bg-emerald-50 text-emerald-800",
};

export function StatusJadwalBadge({ status }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${
        STATUS_CLASS[status] || STATUS_CLASS["Belum Dijadwalkan"]
      }`}
    >
      {status}
    </span>
  );
}

/** Deadline beserta keterangan sisa hari. */
export function DeadlineInfo({ row }) {
  if (!row.deadline) return "-";
  const sisa = row.sisa_hari;
  let ket = "";
  if (sisa !== null && sisa !== undefined) {
    if (sisa < 0) ket = `Lewat ${Math.abs(sisa)} hari`;
    else ket = sisa === 0 ? "Hari terakhir" : `Sisa ${sisa} hari`;
  } else if (row.terlambat) {
    ket = "Dinilai terlambat";
  }
  return (
    <>
      <span className="block whitespace-nowrap font-semibold text-slate-900">{formatHari(row.deadline)}</span>
      {ket && (
        <span className={`text-[11px] font-semibold ${row.terlambat ? "text-red-600" : "text-slate-500"}`}>{ket}</span>
      )}
    </>
  );
}

export function HasilInfo({ row }) {
  if (!row.hasil) return <span className="text-slate-400">Belum ada</span>;
  return (
    <div className="max-w-[220px]">
      <span className={`font-bold ${row.hasil === "Layak" ? "text-emerald-700" : "text-red-700"}`}>{row.hasil}</span>
      {row.catatan && <p className="mt-0.5 text-[11px] text-slate-500 [overflow-wrap:anywhere]">{row.catatan}</p>}
    </div>
  );
}

/** Memuat daftar jadwal rekognisi sesuai peran pengguna yang login. */
export function useJadwalRekognisi(onNotify) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await jadwalRekognisiApi.list();
      setRows(Array.isArray(res?.data) ? res.data : []);
      setError("");
    } catch (err) {
      const msg = err?.message || "Gagal memuat jadwal rekognisi.";
      setError(msg);
      if (onNotify) onNotify(msg);
    } finally {
      setLoading(false);
    }
    // onNotify sengaja tidak menjadi dependensi: identitasnya bisa berubah tiap render induk
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { rows, loading, error, refresh };
}
