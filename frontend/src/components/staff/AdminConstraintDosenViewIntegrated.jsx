import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, CalendarX2, Info, Loader2, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { authApi } from "../../api/auth.js";
import { useSesiList } from "../../hooks/useSesiList.js";

/**
 * Menu "Constraint Jadwal Dosen" (halangan dosen).
 *
 * Dosen dianggap SELALU bisa menguji. Admin hanya mencatat kapan dosen berhalangan:
 * seharian atau sesi tertentu, untuk satu tanggal atau rentang tanggal.
 * Generate Jadwal dan Perubahan Jadwal tidak memakai dosen pada jam itu.
 */

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-900 outline-none transition-colors focus:border-brand-500 focus:ring-4 focus:ring-sky-500/10";

/** Tanggal WIB hari ini, YYYY-MM-DD. */
const hariIniWib = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

/** "2027-01-12" -> "Sel, 12 Jan 2027" */
function formatTanggal(iso) {
  if (!iso) return "-";
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

const formKosong = () => ({
  nip: "",
  tanggal_mulai: hariIniWib(),
  tanggal_akhir: hariIniWib(),
  seharian: true,
  sesiIds: [],
  alasan: "",
});

export default function AdminConstraintDosenViewIntegrated({ dosenList = [], onNotify }) {
  const { sesiList } = useSesiList();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(formKosong);
  const [search, setSearch] = useState("");
  const [tampilLewat, setTampilLewat] = useState(false);

  const muat = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authApi.getConstraintList();
      setRows(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal memuat halangan dosen.");
    } finally {
      setLoading(false);
    }
    // onNotify sengaja tidak menjadi dependensi: identitasnya bisa berubah tiap render induk
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  const set = (key) => (e) => {
    setError("");
    const value = e.target.value;
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      // Tanggal akhir ikut maju bila tanggal mulai melewatinya
      if (key === "tanggal_mulai" && (!prev.tanggal_akhir || prev.tanggal_akhir < value)) next.tanggal_akhir = value;
      return next;
    });
  };

  const toggleSesi = (id) =>
    setForm((prev) => ({
      ...prev,
      sesiIds: prev.sesiIds.includes(id) ? prev.sesiIds.filter((x) => x !== id) : [...prev.sesiIds, id].sort((a, b) => a - b),
    }));
  const presetSesi = (dari, sampai) =>
    setForm((prev) => ({ ...prev, sesiIds: sesiList.map((s) => s.id_sesi).filter((id) => id >= dari && id <= sampai) }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.nip) return setError("Pilih dosen terlebih dahulu.");
    if (form.tanggal_akhir < form.tanggal_mulai) return setError("Tanggal akhir tidak boleh sebelum tanggal mulai.");
    if (!form.seharian && form.sesiIds.length === 0) return setError("Pilih minimal satu sesi yang terhalang, atau pilih Seharian.");
    setSaving(true);
    setError("");
    try {
      const res = await authApi.createConstraint({
        nip: form.nip,
        tanggal_mulai: form.tanggal_mulai,
        tanggal_akhir: form.tanggal_akhir,
        seharian: form.seharian,
        sesiIds: form.seharian ? [] : form.sesiIds,
        alasan: form.alasan.trim(),
      });
      if (onNotify) onNotify(res?.message || "Halangan dosen disimpan.");
      setForm((prev) => ({ ...formKosong(), nip: prev.nip }));
      await muat();
    } catch (err) {
      setError(err?.message || "Gagal menyimpan halangan.");
    } finally {
      setSaving(false);
    }
  };

  const hapus = async (row) => {
    if (!window.confirm(`Hapus halangan ${row.nama_dosen} (${formatTanggal(row.tanggal_mulai)})?`)) return;
    try {
      const res = await authApi.deleteConstraint(row.id_halangan);
      if (onNotify) onNotify(res?.message || "Halangan dihapus.");
      await muat();
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal menghapus halangan.");
    }
  };

  const tampil = useMemo(() => {
    const q = search.trim().toLowerCase();
    const hariIni = hariIniWib();
    return rows.filter((r) => (tampilLewat || r.tanggal_akhir >= hariIni) && (!q || `${r.nama_dosen} ${r.nip}`.toLowerCase().includes(q)));
  }, [rows, search, tampilLewat]);

  const namaSesi = (id) => sesiList.find((s) => s.id_sesi === id);

  return (
    <div className="space-y-6">
      <div className="card-shadow flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white px-8 py-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Constraint Jadwal Dosen</h1>
          <p className="mt-1 text-xs text-slate-500">Catat kapan dosen berhalangan menguji sidang.</p>
        </div>
        <button
          type="button"
          onClick={muat}
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50"
        >
          {loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
          <span>Segarkan</span>
        </button>
      </div>

      <div className="flex gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-5 py-4 text-xs text-sky-900">
        <Info size={18} className="mt-0.5 shrink-0 text-sky-600" />
        <div className="space-y-1">
          <p className="font-bold">Cara kerja</p>
          <p>
            Setiap dosen dianggap <b>selalu bisa menguji</b> pada semua hari kerja dan semua sesi. Anda hanya perlu mencatat
            <b> halangan</b>, misalnya dinas luar, cuti, atau jam mengajar.
          </p>
          <p>
            Generate Jadwal tidak akan memakai dosen pada tanggal dan sesi yang terhalang, dan persetujuan Perubahan Jadwal
            ditolak bila dosennya berhalangan di slot baru.
          </p>
        </div>
      </div>

      <section className="card-shadow rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-rose-50 text-rose-600">
            <CalendarX2 size={18} />
          </div>
          <h2 className="text-base font-bold text-slate-900">Tambah Halangan Dosen</h2>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <label className="block text-xs font-semibold text-slate-700">
              Dosen
              <select value={form.nip} onChange={set("nip")} className={`${inputClass} mt-1.5`} required>
                <option value="">Pilih dosen</option>
                {dosenList.map((d) => (
                  <option key={d.nip} value={d.nip}>
                    {d.nama}
                    {d.kepakaran ? ` (${d.kepakaran})` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Dari tanggal
              <input type="date" value={form.tanggal_mulai} onChange={set("tanggal_mulai")} className={`${inputClass} mt-1.5`} required />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Sampai tanggal
              <input
                type="date"
                min={form.tanggal_mulai}
                value={form.tanggal_akhir}
                onChange={set("tanggal_akhir")}
                className={`${inputClass} mt-1.5`}
                required
              />
            </label>
          </div>

          <fieldset>
            <legend className="text-xs font-semibold text-slate-700">Jam yang terhalang</legend>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {[
                [true, "Seharian (semua sesi)"],
                [false, "Sesi tertentu saja"],
              ].map(([nilai, label]) => (
                <label
                  key={label}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                    form.seharian === nilai ? "border-sky-500 bg-sky-50 text-sky-900" : "border-slate-200 text-slate-700"
                  }`}
                >
                  <input type="radio" name="seharian" checked={form.seharian === nilai} onChange={() => setForm((p) => ({ ...p, seharian: nilai }))} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>

          {!form.seharian && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-700">Pilih sesi yang terhalang</p>
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => presetSesi(1, 4)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
                    Pagi (1–4)
                  </button>
                  <button type="button" onClick={() => presetSesi(6, 9)} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
                    Siang (6–9)
                  </button>
                  <button type="button" onClick={() => setForm((p) => ({ ...p, sesiIds: [] }))} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50">
                    Kosongkan
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {sesiList.map((s) => {
                  const aktif = form.sesiIds.includes(s.id_sesi);
                  return (
                    <button
                      key={s.id_sesi}
                      type="button"
                      onClick={() => toggleSesi(s.id_sesi)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs ${
                        aktif ? "border-rose-500 bg-rose-50 text-rose-800" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="block font-semibold">{s.nama_sesi}</span>
                      <span className="text-[11px] opacity-80">
                        {s.jam_mulai}–{s.jam_selesai} WIB
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <label className="block text-xs font-semibold text-slate-700">
            Alasan (opsional)
            <input
              type="text"
              maxLength={200}
              value={form.alasan}
              onChange={set("alasan")}
              placeholder="Mis. dinas luar kota, cuti, jam mengajar"
              className={`${inputClass} mt-1.5`}
            />
          </label>

          {error && (
            <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              <AlertCircle size={15} className="shrink-0" /> {error}
            </p>
          )}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl brand-gradient px-5 py-2.5 text-xs font-semibold text-white shadow-xs disabled:opacity-50"
            >
              <Plus size={14} /> {saving ? "Menyimpan..." : "Simpan Halangan"}
            </button>
          </div>
        </form>
      </section>

      <section className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-6 py-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-base font-bold text-slate-900">Daftar Halangan Dosen ({tampil.length})</h2>
            <p className="mt-0.5 text-xs text-slate-500">Dosen yang tidak tercantum di sini dianggap bisa menguji.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              <input type="checkbox" checked={tampilLewat} onChange={(e) => setTampilLewat(e.target.checked)} />
              Tampilkan yang sudah lewat
            </label>
            <div className="relative">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari dosen / NIP..."
                className="w-48 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-brand-500 focus:bg-white"
              />
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-3.5">Dosen</th>
                <th className="px-4 py-3.5">Tanggal</th>
                <th className="px-4 py-3.5">Jam terhalang</th>
                <th className="px-4 py-3.5">Alasan</th>
                <th className="px-6 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                    Memuat halangan dosen...
                  </td>
                </tr>
              ) : tampil.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                    Belum ada halangan. Semua dosen dianggap bisa menguji.
                  </td>
                </tr>
              ) : (
                tampil.map((r) => (
                  <tr key={r.id_halangan} className="hover:bg-slate-50/60">
                    <td className="px-6 py-4 align-top">
                      <p className="font-bold text-slate-900">{r.nama_dosen}</p>
                      <p className="font-mono text-[11px] text-slate-500">{r.nip}</p>
                      {r.kepakaran && <p className="mt-1 text-[11px] font-medium text-sky-700">{r.kepakaran}</p>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 align-top font-semibold text-slate-900">
                      {formatTanggal(r.tanggal_mulai)}
                      {r.tanggal_akhir !== r.tanggal_mulai && (
                        <span className="block font-normal text-slate-500">s.d. {formatTanggal(r.tanggal_akhir)}</span>
                      )}
                    </td>
                    <td className="px-4 py-4 align-top">
                      {r.seharian ? (
                        <span className="inline-block rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          Seharian
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {r.sesi.map((id) => {
                            const s = namaSesi(id);
                            return (
                              <span
                                key={id}
                                title={s ? `${s.jam_mulai}–${s.jam_selesai} WIB` : undefined}
                                className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700"
                              >
                                {s ? s.nama_sesi : `Sesi ${id}`}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </td>
                    <td className="max-w-[240px] px-4 py-4 align-top [overflow-wrap:anywhere]">{r.alasan || "-"}</td>
                    <td className="px-6 py-4 text-right align-top">
                      <button
                        type="button"
                        onClick={() => hapus(r)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
                      >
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
    </div>
  );
}
