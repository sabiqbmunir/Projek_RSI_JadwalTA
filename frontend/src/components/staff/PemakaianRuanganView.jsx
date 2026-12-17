import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, DoorClosed, Plus, Trash2 } from "lucide-react";
import { pemakaianRuanganApi } from "../../api/pemakaianRuangan.js";
import { perubahanJadwalApi } from "../../api/perubahanJadwal.js";
import { useSesiList } from "../../hooks/useSesiList.js";

/**
 * Pemakaian ruangan (di bawah panel Google Sheets pada menu Jadwal Ruangan).
 * Ruangan dianggap KOSONG kecuali ada pemakaian; admin bisa menambah pemakaian manual:
 *  - setiap minggu: hari + jam (opsional berlaku dari/sampai tanggal, mis. satu semester)
 *  - tanggal tertentu: rentang tanggal + jam (mis. ruangan dipakai acara)
 */

const HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-sky-500/10";

const formatTanggal = (iso) =>
  iso
    ? new Date(`${iso}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    : "";

/** "Setiap Senin" / "Setiap Senin, 2 Feb 2027 s.d. 30 Jun 2027" / "12 Jan 2027 s.d. 14 Jan 2027" */
function kapan(p) {
  const rentang = p.tanggal_mulai || p.tanggal_akhir
    ? `${formatTanggal(p.tanggal_mulai) || "…"}${p.tanggal_akhir && p.tanggal_akhir !== p.tanggal_mulai ? ` s.d. ${formatTanggal(p.tanggal_akhir)}` : ""}`
    : "";
  if (p.hari) return rentang ? `Setiap ${p.hari}, ${rentang}` : `Setiap ${p.hari}`;
  return rentang;
}

const formKosong = () => ({
  id_ruangan: "",
  jenis: "mingguan",
  hari: "Senin",
  tanggal_mulai: "",
  tanggal_akhir: "",
  jam_mulai: "07:30",
  jam_selesai: "09:15",
  keterangan: "",
});

export default function PemakaianRuanganView({ onNotify }) {
  const { sesiList } = useSesiList();
  const [ruanganList, setRuanganList] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(formKosong);
  const [filterRuang, setFilterRuang] = useState("");

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      const res = await pemakaianRuanganApi.list();
      setRows(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal memuat pemakaian ruangan.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    muat();
    perubahanJadwalApi.ruangan().then(setRuanganList).catch(() => setRuanganList([]));
  }, [muat]);

  const set = (key) => (e) => {
    setError("");
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  };

  /** Isi jam dari sesi sidang (mis. pakai Sesi 1-4 = 08:00-12:00). */
  const pakaiSesi = (dari, sampai) => {
    const a = sesiList.find((s) => s.id_sesi === dari);
    const b = sesiList.find((s) => s.id_sesi === sampai);
    if (a && b) setForm((prev) => ({ ...prev, jam_mulai: a.jam_mulai, jam_selesai: b.jam_selesai }));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.id_ruangan) return setError("Pilih ruangan.");
    if (form.jam_selesai <= form.jam_mulai) return setError("Jam selesai harus setelah jam mulai.");
    if (form.jenis === "tanggal" && (!form.tanggal_mulai || !form.tanggal_akhir)) return setError("Isi tanggal mulai dan tanggal akhir.");
    setSaving(true);
    try {
      const data = {
        id_ruangan: Number(form.id_ruangan),
        jenis: form.jenis,
        jam_mulai: form.jam_mulai,
        jam_selesai: form.jam_selesai,
        keterangan: form.keterangan.trim(),
        ...(form.jenis === "mingguan" ? { hari: form.hari } : {}),
        ...(form.tanggal_mulai ? { tanggal_mulai: form.tanggal_mulai } : {}),
        ...(form.tanggal_akhir ? { tanggal_akhir: form.tanggal_akhir } : {}),
      };
      const res = await pemakaianRuanganApi.create(data);
      if (onNotify) onNotify(res?.message || "Pemakaian ruangan disimpan.");
      setForm((prev) => ({ ...formKosong(), id_ruangan: prev.id_ruangan, jenis: prev.jenis }));
      await muat();
    } catch (err) {
      setError(err?.message || "Gagal menyimpan pemakaian.");
    } finally {
      setSaving(false);
    }
  };

  const hapus = async (p) => {
    const tambahan = p.sumber === "Sheets" ? "\n\nPemakaian ini dari Google Sheets dan akan muncul lagi saat diperbarui dari Sheets." : "";
    if (!window.confirm(`Hapus pemakaian ${p.nama_ruangan} (${kapan(p)}, ${p.jam_mulai}–${p.jam_selesai})?${tambahan}`)) return;
    try {
      const res = await pemakaianRuanganApi.remove(p.id_pemakaian);
      if (onNotify) onNotify(res?.message || "Pemakaian dihapus.");
      await muat();
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal menghapus pemakaian.");
    }
  };

  const tampil = useMemo(() => rows.filter((r) => !filterRuang || String(r.id_ruangan) === filterRuang), [rows, filterRuang]);
  const ruangTanpaPemakaian = ruanganList.filter((r) => !rows.some((p) => p.id_ruangan === r.id_ruangan));

  return (
    <section className="card-shadow rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
      <div className="mb-1 flex items-center gap-2.5">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-600">
          <DoorClosed size={18} />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">Pemakaian Ruangan</h2>
          <p className="text-xs text-slate-500">
            Ruangan dianggap <b>kosong</b> kecuali tercatat dipakai di sini. Sidang tidak akan dijadwalkan pada jam pemakaian.
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-5 space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
        <p className="text-xs font-bold text-slate-800">Tambah pemakaian manual</p>
        <div className="grid gap-3 md:grid-cols-4">
          <label className="block text-xs font-semibold text-slate-700 md:col-span-2">
            Ruangan
            <select value={form.id_ruangan} onChange={set("id_ruangan")} className={`${inputClass} mt-1.5`} required>
              <option value="">Pilih ruangan</option>
              {ruanganList.map((r) => (
                <option key={r.id_ruangan} value={r.id_ruangan}>
                  {r.nama_ruangan}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="md:col-span-2">
            <legend className="text-xs font-semibold text-slate-700">Berlaku</legend>
            <div className="mt-1.5 flex gap-2">
              {[
                ["mingguan", "Setiap minggu"],
                ["tanggal", "Tanggal tertentu"],
              ].map(([nilai, label]) => (
                <label
                  key={nilai}
                  className={`flex flex-1 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold ${
                    form.jenis === nilai ? "border-sky-500 bg-sky-50 text-sky-900" : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  <input type="radio" name="jenis" checked={form.jenis === nilai} onChange={() => setForm((p) => ({ ...p, jenis: nilai }))} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          {form.jenis === "mingguan" && (
            <label className="block text-xs font-semibold text-slate-700">
              Hari
              <select value={form.hari} onChange={set("hari")} className={`${inputClass} mt-1.5`}>
                {HARI.map((h) => (
                  <option key={h}>{h}</option>
                ))}
              </select>
            </label>
          )}
          <label className="block text-xs font-semibold text-slate-700">
            {form.jenis === "mingguan" ? "Berlaku dari (opsional)" : "Dari tanggal"}
            <input type="date" value={form.tanggal_mulai} onChange={set("tanggal_mulai")} className={`${inputClass} mt-1.5`} required={form.jenis === "tanggal"} />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            {form.jenis === "mingguan" ? "Sampai (opsional)" : "Sampai tanggal"}
            <input
              type="date"
              min={form.tanggal_mulai || undefined}
              value={form.tanggal_akhir}
              onChange={set("tanggal_akhir")}
              className={`${inputClass} mt-1.5`}
              required={form.jenis === "tanggal"}
            />
          </label>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <label className="block text-xs font-semibold text-slate-700">
            Jam mulai
            <input type="time" value={form.jam_mulai} onChange={set("jam_mulai")} className={`${inputClass} mt-1.5`} required />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Jam selesai
            <input type="time" value={form.jam_selesai} onChange={set("jam_selesai")} className={`${inputClass} mt-1.5`} required />
          </label>
          <div className="text-xs font-semibold text-slate-700 md:col-span-2">
            Isi cepat dari sesi sidang
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {[
                [1, 4, "Pagi (Sesi 1–4)"],
                [6, 9, "Siang (Sesi 6–9)"],
                [1, 9, "Seharian"],
              ].map(([a, b, label]) => (
                <button key={label} type="button" onClick={() => pakaiSesi(a, b)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="block text-xs font-semibold text-slate-700">
          Keterangan (opsional)
          <input type="text" maxLength={200} value={form.keterangan} onChange={set("keterangan")} placeholder="Mis. Kuliah Basis Data, rapat jurusan, renovasi" className={`${inputClass} mt-1.5`} />
        </label>

        {error && (
          <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
            <AlertCircle size={15} className="shrink-0" /> {error}
          </p>
        )}
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl brand-gradient px-5 py-2.5 text-xs font-semibold text-white shadow-xs disabled:opacity-50">
            <Plus size={14} /> {saving ? "Menyimpan..." : "Simpan Pemakaian"}
          </button>
        </div>
      </form>

      <div className="mt-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <p className="text-xs font-bold text-slate-800">Daftar pemakaian ({tampil.length})</p>
        <select value={filterRuang} onChange={(e) => setFilterRuang(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs">
          <option value="">Semua ruangan</option>
          {ruanganList.map((r) => (
            <option key={r.id_ruangan} value={r.id_ruangan}>
              {r.nama_ruangan}
            </option>
          ))}
        </select>
      </div>
      {ruangTanpaPemakaian.length > 0 && !filterRuang && (
        <p className="mt-2 text-[11px] text-slate-500">
          Selalu kosong (tidak ada pemakaian): {ruangTanpaPemakaian.map((r) => r.nama_ruangan).join(", ")}
        </p>
      )}
      <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[760px] text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-600">
            <tr>
              <th className="px-4 py-3">Ruangan</th>
              <th className="px-4 py-3">Kapan</th>
              <th className="px-4 py-3">Jam</th>
              <th className="px-4 py-3">Keterangan</th>
              <th className="px-4 py-3">Sumber</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-400">Memuat pemakaian ruangan...</td>
              </tr>
            ) : tampil.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-400">Belum ada pemakaian. Ruangan dianggap kosong.</td>
              </tr>
            ) : (
              tampil.map((p) => (
                <tr key={p.id_pemakaian} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3 font-semibold text-slate-900">{p.nama_ruangan}</td>
                  <td className="px-4 py-3">{kapan(p)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{p.jam_mulai}–{p.jam_selesai}</td>
                  <td className="max-w-[260px] px-4 py-3 [overflow-wrap:anywhere]">{p.keterangan || "-"}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                        p.sumber === "Sheets" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-sky-200 bg-sky-50 text-sky-700"
                      }`}
                    >
                      {p.sumber === "Sheets" ? "Google Sheets" : "Manual"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => hapus(p)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700 hover:bg-rose-100">
                      <Trash2 size={12} /> Hapus
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
