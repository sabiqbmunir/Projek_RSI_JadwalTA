import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  Clock,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { authApi } from "../../api/auth.js";

const SESI_OPTIONS = [
  { id: 1, label: "Sesi 1", time: "08:00-09:00" },
  { id: 2, label: "Sesi 2", time: "09:00-10:00" },
  { id: 3, label: "Sesi 3", time: "10:00-11:00" },
  { id: 4, label: "Sesi 4", time: "11:00-12:00" },
  { id: 5, label: "Sesi 5", time: "12:00-13:00" },
  { id: 6, label: "Sesi 6", time: "13:00-14:00" },
  { id: 7, label: "Sesi 7", time: "14:00-15:00" },
  { id: 8, label: "Sesi 8", time: "15:00-16:00" },
  { id: 9, label: "Sesi 9", time: "16:00-17:00" },
];

const TAHAP_OPTIONS = [
  { id: "sempro", label: "Jadwal TA (Sempro)" },
  { id: "sidang_akhir", label: "Sidang Akhir" },
  { id: "keduanya", label: "TA & Sidang Akhir" },
];

const FALLBACK_DOSEN = [
  {
    nip: "198005152005011002",
    nama: "Dr. Budi Santoso, M.Kom.",
    kepakaran: "Enterprise Architecture, DIKE",
  },
];

const EMPTY_FORM = {
  nip: "",
  tahap: "keduanya",
  statusKetersediaan: "tersedia",
  tanggal: new Date().toISOString().slice(0, 10),
  sesiIds: [1, 2],
  blokirSeharian: false,
  maksSesiPerHari: 3,
  catatan: "",
};

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-900 outline-none transition-colors focus:border-[#0ea5e9] focus:ring-4 focus:ring-sky-500/10";

function formatTanggalIndonesia(isoDate) {
  if (!isoDate) return "-";
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatTahapLabel(tahap) {
  return TAHAP_OPTIONS.find((t) => t.id === tahap)?.label || tahap;
}

export default function AdminConstraintDosenViewIntegrated({
  dosenList = [],
  onNotify,
}) {
  const availableDosen = useMemo(
    () => (Array.isArray(dosenList) && dosenList.length > 0 ? dosenList : FALLBACK_DOSEN),
    [dosenList]
  );

  const [constraints, setConstraints] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_FORM, nip: availableDosen[0]?.nip || "" });
  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterTahap, setFilterTahap] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  const selectedDosen = availableDosen.find((d) => d.nip === form.nip) || availableDosen[0];
  const activeNip = selectedDosen?.nip || "";
  const isBlocked = form.statusKetersediaan === "diblokir";

  // Fetch constraints from backend
  const fetchConstraints = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authApi.getConstraintList();
      if (Array.isArray(res?.data)) {
        setConstraints(res.data);
      }
    } catch (err) {
      if (onNotify) {
        onNotify(err.message || "Gagal memuat daftar constraint dari backend.");
      }
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    fetchConstraints();
  }, [fetchConstraints]);

  const toggleSesi = (sesiId) => {
    setFormError("");
    setForm((prev) => {
      const exists = prev.sesiIds.includes(sesiId);
      const nextSesi = exists
        ? prev.sesiIds.filter((id) => id !== sesiId)
        : [...prev.sesiIds, sesiId].sort((a, b) => a - b);
      return { ...prev, sesiIds: nextSesi, blokirSeharian: false };
    });
  };

  const applySesiPreset = (presetIds) => {
    setFormError("");
    setForm((prev) => ({ ...prev, sesiIds: presetIds, blokirSeharian: false }));
  };

  const resetFormToNew = () => {
    setEditingId(null);
    setFormError("");
    setForm({
      ...EMPTY_FORM,
      nip: availableDosen[0]?.nip || "",
      tanggal: new Date().toISOString().slice(0, 10),
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDosen) {
      setFormError("Pilih dosen terlebih dahulu.");
      return;
    }
    if (!form.tanggal) {
      setFormError("Tanggal constraint wajib diisi.");
      return;
    }
    const needSessions = !isBlocked || !form.blokirSeharian;
    if (needSessions && form.sesiIds.length === 0) {
      setFormError("Pilih minimal 1 sesi jam atau aktifkan opsi Blokir Seharian Penuh.");
      return;
    }

    setSaving(true);
    setFormError("");

    try {
      const payload = {
        nip: selectedDosen.nip,
        tanggal: form.tanggal,
        sesiIds: isBlocked && form.blokirSeharian ? [] : form.sesiIds,
        statusKetersediaan: form.statusKetersediaan,
        blokirSeharian: isBlocked && form.blokirSeharian,
        tahap: form.tahap,
        maksSesiPerHari: isBlocked ? 0 : Math.max(1, Math.min(9, Number(form.maksSesiPerHari) || 1)),
        catatan: form.catatan.trim(),
      };

      let res;
      if (editingId) {
        // Update existing constraint
        res = await authApi.updateConstraint(editingId, {
          tanggal: payload.tanggal,
          sesiIds: payload.sesiIds,
        });
      } else {
        // Create new constraint
        res = await authApi.createConstraint(payload);
      }

      if (onNotify) {
        onNotify(
          res?.message ||
            (editingId
              ? `Constraint jadwal ${selectedDosen.nama} berhasil diperbarui.`
              : `Constraint jadwal ${selectedDosen.nama} berhasil ditambahkan.`)
        );
      }

      resetFormToNew();
      await fetchConstraints();
    } catch (err) {
      setFormError(err.message || "Gagal menyimpan constraint.");
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (item) => {
    setEditingId(item.id_jadwal_kosong);
    setFormError("");
    setForm({
      nip: item.nip,
      tahap: "keduanya",
      statusKetersediaan: "tersedia",
      tanggal: item.tanggal,
      sesiIds: item.sesiIds || [],
      blokirSeharian: false,
      maksSesiPerHari: 3,
      catatan: "",
    });
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Hapus constraint ${item.nama_dosen} tanggal ${item.tanggal}?`)) {
      return;
    }

    if (editingId === item.id_jadwal_kosong) {
      resetFormToNew();
    }

    try {
      const res = await authApi.deleteConstraint(item.id_jadwal_kosong);
      if (onNotify) {
        onNotify(res?.message || `Constraint ${item.nama_dosen} (${item.tanggal}) berhasil dihapus.`);
      }
      await fetchConstraints();
    } catch (err) {
      if (onNotify) {
        onNotify(err.message || "Gagal menghapus constraint.");
      }
    }
  };

  const filteredConstraints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return constraints.filter((item) => {
      // Note: Backend constraint tidak memiliki field 'tahap' dan 'statusKetersediaan'
      // karena hanya menyimpan jadwal kosong. Filter ini bisa disesuaikan.
      if (q) {
        const hay = `${item.nama_dosen} ${item.nip}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [constraints, searchQuery]);

  const totalTersedia = constraints.length;
  const totalDiblokir = 0; // Backend saat ini hanya menyimpan jadwal kosong, bukan blokir

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="card-shadow flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white px-8 py-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Constraint Jadwal Dosen
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-[11px] font-semibold text-emerald-800">
              Terintegrasi dengan Backend
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Input ketersediaan sesi, kuota menguji harian, dan tanggal berhalangan dosen untuk penyusunan Jadwal TA (Sempro) dan Sidang Akhir.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchConstraints}
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-50"
        >
          {loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
          <span>Refresh Data</span>
        </button>
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card-shadow rounded-2xl border border-slate-200/90 bg-white px-6 py-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Aturan Constraint
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{constraints.length}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Entri constraint tersimpan di database</p>
        </div>

        <div className="card-shadow rounded-2xl border border-emerald-200/80 bg-white px-6 py-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
            Jadwal Kosong / Tersedia
          </p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">{totalTersedia}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Slot sesi siap dipakai scheduler</p>
        </div>

        <div className="card-shadow rounded-2xl border border-rose-200/80 bg-white px-6 py-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
            Tanggal / Sesi Diblokir
          </p>
          <p className="mt-1 text-2xl font-extrabold text-rose-700">{totalDiblokir}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Pengecualian jadwal berhalangan</p>
        </div>
      </div>

      {/* Form Input Constraint */}
      <section className="card-shadow rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-[#0ea5e9]">
              <SlidersHorizontal size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {editingId ? "Edit Constraint Jadwal Dosen" : "Input Constraint Jadwal Dosen"}
              </h2>
              <p className="text-xs text-slate-500">
                Tentukan dosen, tahap sidang, tanggal, serta sesi jam yang diizinkan atau dikecualikan.
              </p>
            </div>
          </div>

          {editingId && (
            <button
              type="button"
              onClick={resetFormToNew}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <X size={14} />
              <span>Batal Edit</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {/* Pilih Dosen */}
            <div className="lg:col-span-2">
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Dosen Penguji / Pembimbing
              </label>
              <select
                value={activeNip}
                onChange={(e) => {
                  setFormError("");
                  setForm((prev) => ({ ...prev, nip: e.target.value }));
                }}
                disabled={editingId !== null}
                className={`${inputClass} ${editingId ? "bg-slate-100 cursor-not-allowed" : ""}`}
              >
                {availableDosen.map((d) => (
                  <option key={d.nip} value={d.nip}>
                    {d.nama} ({d.nip})
                  </option>
                ))}
              </select>
              {selectedDosen?.kepakaran && (
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Kepakaran:{" "}
                  <span className="font-semibold text-sky-700">{selectedDosen.kepakaran}</span>
                </p>
              )}
            </div>

            {/* Tanggal */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Tanggal Berlaku
              </label>
              <input
                type="date"
                value={form.tanggal}
                onChange={(e) => {
                  setFormError("");
                  setForm((prev) => ({ ...prev, tanggal: e.target.value }));
                }}
                className={inputClass}
                required
              />
              <p className="mt-1.5 text-[11px] text-slate-500">
                Hari:{" "}
                <span className="font-semibold text-slate-700">
                  {formatTanggalIndonesia(form.tanggal)}
                </span>
              </p>
            </div>

            {/* Maksimal Sesi per Hari */}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Maks. Sesi Menguji / Hari
              </label>
              <input
                type="number"
                min={1}
                max={9}
                disabled={isBlocked}
                value={isBlocked ? 0 : form.maksSesiPerHari}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    maksSesiPerHari: Number(e.target.value) || 1,
                  }))
                }
                className={`${inputClass} disabled:bg-slate-100 disabled:text-slate-400`}
              />
              <p className="mt-1.5 text-[11px] text-slate-500">
                {isBlocked
                  ? "Tidak berlaku saat tanggal diblokir"
                  : "Batas beban menguji harian (1–9 sesi)"}
              </p>
            </div>
          </div>

          {/* Pemilihan Sesi Jam */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock size={15} className="text-[#0ea5e9]" />
                <span className="text-xs font-bold text-slate-800">
                  Pilih Sesi Jam Tersedia (Jadwal Kosong Dosen)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applySesiPreset([1, 2, 3, 4])}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Pagi (1–4)
                </button>
                <button
                  type="button"
                  onClick={() => applySesiPreset([6, 7, 8, 9])}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Siang (6–9)
                </button>
                <button
                  type="button"
                  onClick={() => applySesiPreset(SESI_OPTIONS.map((s) => s.id))}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Pilih Semua
                </button>
                <button
                  type="button"
                  onClick={() => applySesiPreset([])}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {SESI_OPTIONS.map((sesi) => {
                const selected = form.sesiIds.includes(sesi.id);
                return (
                  <button
                    key={sesi.id}
                    type="button"
                    onClick={() => toggleSesi(sesi.id)}
                    className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                      selected
                        ? "border-[#0ea5e9] bg-[#0ea5e9] text-white shadow-xs"
                        : "border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50/40"
                    }`}
                  >
                    <span className="block text-xs font-bold">{sesi.label}</span>
                    <span
                      className={`block text-[11px] ${
                        selected ? "text-white/90" : "text-slate-500"
                      }`}
                    >
                      {sesi.time} WIB
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Catatan & Submit */}
          <div className="grid items-end gap-4 md:grid-cols-[1fr_auto]">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Catatan / Alasan Constraint (Opsional)
              </label>
              <input
                type="text"
                maxLength={200}
                placeholder="Contoh: Hanya bersedia menguji topik Cyber Security atau hindari jam mengajar..."
                value={form.catatan}
                onChange={(e) => setForm((prev) => ({ ...prev, catatan: e.target.value }))}
                className={inputClass}
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-[40px] items-center justify-center gap-2 rounded-xl bg-[#0ea5e9] px-5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-600 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Plus size={15} />
              )}
              <span>{editingId ? "Simpan Perubahan" : "Tambah Constraint"}</span>
            </button>
          </div>

          {formError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              <AlertCircle size={15} className="shrink-0" />
              <span>{formError}</span>
            </div>
          )}
        </form>
      </section>

      {/* Tabel Daftar Constraint */}
      <section className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-6 py-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Daftar Constraint Dosen ({filteredConstraints.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Ringkasan constraint dosen yang tersimpan di database dan akan digunakan oleh scheduler.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari dosen / NIP..."
                className="w-48 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-[#0ea5e9] focus:bg-white"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 size={32} className="animate-spin text-[#0ea5e9]" />
            </div>
          ) : (
            <table className="w-full min-w-[880px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-6 py-3.5">Dosen &amp; Kepakaran</th>
                  <th className="px-4 py-3.5">Tanggal</th>
                  <th className="px-4 py-3.5">Sesi Tersedia</th>
                  <th className="px-6 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredConstraints.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-slate-400">
                      Belum ada constraint dosen yang cocok dengan filter aktif.
                    </td>
                  </tr>
                ) : (
                  filteredConstraints.map((item) => {
                    return (
                      <tr key={item.id_jadwal_kosong} className="transition-colors hover:bg-slate-50/60">
                        <td className="px-6 py-4 align-top">
                          <p className="font-bold text-slate-900">{item.nama_dosen}</p>
                          <p className="font-mono text-[11px] text-slate-500">{item.nip}</p>
                          {item.kepakaran && item.kepakaran !== "-" && (
                            <p className="mt-1 text-[11px] font-medium text-sky-700">
                              {item.kepakaran}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-4 align-top whitespace-nowrap">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                            <CalendarDays size={13} className="text-slate-400" />
                            <span>{item.tanggal}</span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {formatTanggalIndonesia(item.tanggal)}
                          </p>
                        </td>

                        <td className="px-4 py-4 align-top">
                          <div className="flex flex-wrap gap-1">
                            {(item.sesiIds || []).map((sid) => {
                              const spec = SESI_OPTIONS.find((s) => s.id === sid);
                              return (
                                <span
                                  key={sid}
                                  title={spec ? `${spec.label} (${spec.time} WIB)` : `Sesi ${sid}`}
                                  className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                                >
                                  {spec ? spec.label : `Sesi ${sid}`}
                                </span>
                              );
                            })}
                          </div>
                        </td>

                        <td className="px-6 py-4 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(item)}
                              className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 font-semibold text-sky-700 transition-colors hover:bg-sky-100"
                            >
                              <Pencil size={12} />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                            >
                              <Trash2 size={12} />
                              <span>Hapus</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
