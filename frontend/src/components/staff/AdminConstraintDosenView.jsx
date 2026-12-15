import { useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  Clock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";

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
  {
    nip: "197501012000011001",
    nama: "Bambang Widoyono, M.T.",
    kepakaran: "Cyber Security, CSE",
  },
  {
    nip: "198503122010121003",
    nama: "Dr. Siti Aminah, M.T.",
    kepakaran: "ISHC, DIKE",
  },
];

export const INITIAL_DOSEN_CONSTRAINTS = [
  {
    id: "cst-1",
    nip: "198005152005011002",
    namaDosen: "Dr. Budi Santoso, M.Kom.",
    kepakaran: "Enterprise Architecture, DIKE",
    tahap: "keduanya",
    statusKetersediaan: "tersedia",
    tanggal: "2026-12-14",
    sesiIds: [1, 2, 3, 4],
    blokirSeharian: false,
    maksSesiPerHari: 3,
    catatan: "Prioritas menguji mahasiswa bimbingan di sesi pagi.",
  },
  {
    id: "cst-2",
    nip: "197501012000011001",
    namaDosen: "Bambang Widoyono, M.T.",
    kepakaran: "Cyber Security, CSE",
    tahap: "sidang_akhir",
    statusKetersediaan: "tersedia",
    tanggal: "2026-12-15",
    sesiIds: [6, 7, 8],
    blokirSeharian: false,
    maksSesiPerHari: 2,
    catatan: "Tersedia untuk Sidang Akhir setelah pukul 13.00 WIB.",
  },
  {
    id: "cst-3",
    nip: "198503122010121003",
    namaDosen: "Dr. Siti Aminah, M.T.",
    kepakaran: "ISHC, DIKE",
    tahap: "sempro",
    statusKetersediaan: "diblokir",
    tanggal: "2026-12-16",
    sesiIds: [],
    blokirSeharian: true,
    maksSesiPerHari: 0,
    catatan: "Sedang bertugas menghadiri rapat akreditasi fakultas.",
  },
];

const EMPTY_FORM = {
  nip: "",
  tahap: "keduanya",
  statusKetersediaan: "tersedia",
  tanggal: "2026-12-14",
  sesiIds: [1, 2],
  blokirSeharian: false,
  maksSesiPerHari: 3,
  catatan: "",
};

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-900 outline-none transition-colors focus:border-brand-500 focus:ring-4 focus:ring-sky-500/10";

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

export default function AdminConstraintDosenView({
  dosenList = [],
  constraints = INITIAL_DOSEN_CONSTRAINTS,
  onSaveConstraint,
  onDeleteConstraint,
  onResetConstraints,
  onNotify,
}) {
  const availableDosen = useMemo(
    () => (Array.isArray(dosenList) && dosenList.length > 0 ? dosenList : FALLBACK_DOSEN),
    [dosenList]
  );

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterTahap, setFilterTahap] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  const selectedDosen = availableDosen.find((d) => d.nip === form.nip) || availableDosen[0];
  const activeNip = selectedDosen?.nip || "";
  const isBlocked = form.statusKetersediaan === "diblokir";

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
    });
  };

  const handleSubmit = (e) => {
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

    const maksSesi = isBlocked ? 0 : Math.max(1, Math.min(9, Number(form.maksSesiPerHari) || 1));
    const entry = {
      id: editingId || `cst-${Date.now()}`,
      nip: selectedDosen.nip,
      namaDosen: selectedDosen.nama,
      kepakaran: selectedDosen.kepakaran || "-",
      tahap: form.tahap,
      statusKetersediaan: form.statusKetersediaan,
      tanggal: form.tanggal,
      sesiIds: isBlocked && form.blokirSeharian ? [] : [...form.sesiIds].sort((a, b) => a - b),
      blokirSeharian: isBlocked && form.blokirSeharian,
      maksSesiPerHari: maksSesi,
      catatan: form.catatan.trim(),
    };

    if (onSaveConstraint) {
      onSaveConstraint(entry, Boolean(editingId));
    }
    if (onNotify) {
      onNotify(
        editingId
          ? `Constraint jadwal ${selectedDosen.nama} berhasil diperbarui (pratinjau frontend).`
          : `Constraint jadwal ${selectedDosen.nama} berhasil ditambahkan (pratinjau frontend).`
      );
    }
    resetFormToNew();
  };

  const handleStartEdit = (item) => {
    setEditingId(item.id);
    setFormError("");
    setForm({
      nip: item.nip,
      tahap: item.tahap,
      statusKetersediaan: item.statusKetersediaan,
      tanggal: item.tanggal,
      sesiIds: item.sesiIds || [],
      blokirSeharian: Boolean(item.blokirSeharian),
      maksSesiPerHari: item.maksSesiPerHari || 3,
      catatan: item.catatan || "",
    });
  };

  const handleDelete = (item) => {
    if (editingId === item.id) {
      resetFormToNew();
    }
    if (onDeleteConstraint) {
      onDeleteConstraint(item.id);
    }
    if (onNotify) {
      onNotify(`Constraint ${item.namaDosen} (${item.tanggal}) dihapus dari daftar pratinjau.`);
    }
  };

  const filteredConstraints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return constraints.filter((item) => {
      if (filterTahap !== "all" && item.tahap !== filterTahap) return false;
      if (filterStatus !== "all" && item.statusKetersediaan !== filterStatus) return false;
      if (q) {
        const hay = `${item.namaDosen} ${item.nip} ${item.catatan || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [constraints, filterTahap, filterStatus, searchQuery]);

  const totalTersedia = constraints.filter((c) => c.statusKetersediaan === "tersedia").length;
  const totalDiblokir = constraints.filter((c) => c.statusKetersediaan === "diblokir").length;

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="card-shadow flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white px-8 py-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Constraint Jadwal Dosen
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-[11px] font-semibold text-amber-800">
              Mode Frontend (Belum Terintegrasi Backend)
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Input ketersediaan sesi, kuota menguji harian, dan tanggal berhalangan dosen untuk penyusunan Jadwal TA (Sempro) dan Sidang Akhir.
          </p>
        </div>

        {onResetConstraints && (
          <button
            type="button"
            onClick={() => {
              onResetConstraints();
              resetFormToNew();
              if (onNotify) onNotify("Daftar constraint simulasi dikembalikan ke contoh awal.");
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
          >
            <RotateCcw size={14} />
            <span>Reset Simulasi</span>
          </button>
        )}
      </div>

      {/* Ringkasan Statistik */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card-shadow rounded-2xl border border-slate-200/90 bg-white px-6 py-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Total Aturan Constraint
          </p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{constraints.length}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Entri constraint tersimpan di UI</p>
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
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-sky-50 text-brand-600">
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
                className={inputClass}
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

          <div className="grid gap-4 md:grid-cols-2">
            {/* Jenis Tahap Sidang */}
            <div>
              <p className="mb-2 text-xs font-bold text-slate-700">Berlaku Untuk Tahap</p>
              <div className="flex flex-wrap gap-2">
                {TAHAP_OPTIONS.map((opt) => {
                  const active = form.tahap === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, tahap: opt.id }))}
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? "brand-gradient text-white shadow-xs"
                          : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Status Ketersediaan */}
            <div>
              <p className="mb-2 text-xs font-bold text-slate-700">Jenis Constraint Ketersediaan</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      statusKetersediaan: "tersedia",
                      blokirSeharian: false,
                    }))
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                    form.statusKetersediaan === "tersedia"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  }`}
                >
                  <Check size={14} />
                  <span>Tersedia Menguji (Jadwal Kosong)</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      statusKetersediaan: "diblokir",
                    }))
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                    form.statusKetersediaan === "diblokir"
                      ? "bg-rose-600 text-white shadow-xs"
                      : "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                  }`}
                >
                  <X size={14} />
                  <span>Tidak Tersedia / Blokir</span>
                </button>
              </div>
            </div>
          </div>

          {/* Pemilihan Sesi Jam */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock size={15} className="text-brand-600" />
                <span className="text-xs font-bold text-slate-800">
                  {isBlocked
                    ? "Pilih Sesi yang Diblokir"
                    : "Pilih Sesi Jam Tersedia (Jadwal Kosong Dosen)"}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {isBlocked && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        blokirSeharian: !prev.blokirSeharian,
                        sesiIds: !prev.blokirSeharian ? [] : prev.sesiIds,
                      }))
                    }
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      form.blokirSeharian
                        ? "bg-rose-600 text-white"
                        : "border border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                    }`}
                  >
                    {form.blokirSeharian ? "Seharian Penuh Aktif" : "Blokir Seharian Penuh"}
                  </button>
                )}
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

            {isBlocked && form.blokirSeharian ? (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                Seluruh sesi pada tanggal ini ditandai tidak tersedia untuk penjadwalan TA maupun Sidang Akhir.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {SESI_OPTIONS.map((sesi) => {
                  const selected = form.sesiIds.includes(sesi.id);
                  const activeCls = isBlocked
                    ? "border-rose-500 bg-rose-600 text-white shadow-xs"
                    : "border-brand-500 brand-gradient text-white shadow-xs";
                  return (
                    <button
                      key={sesi.id}
                      type="button"
                      onClick={() => toggleSesi(sesi.id)}
                      className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                        selected
                          ? activeCls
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
            )}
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
              className="inline-flex h-[40px] items-center justify-center gap-2 rounded-xl brand-gradient px-5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-600"
            >
              <Plus size={15} />
              <span>{editingId ? "Simpan Perubahan Constraint" : "Tambah Constraint"}</span>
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

      {/* Tabel Daftar Constraint Tersimpan (State Frontend) */}
      <section className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-6 py-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Daftar Constraint Dosen ({filteredConstraints.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Ringkasan constraint dosen yang akan dijadikan acuan generator Jadwal TA &amp; Sidang Akhir.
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
                className="w-48 rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-brand-500 focus:bg-white"
              />
            </div>

            <select
              value={filterTahap}
              onChange={(e) => setFilterTahap(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-brand-500"
            >
              <option value="all">Semua Tahap</option>
              {TAHAP_OPTIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-brand-500"
            >
              <option value="all">Semua Status</option>
              <option value="tersedia">Tersedia</option>
              <option value="diblokir">Diblokir</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-3.5">Dosen &amp; Kepakaran</th>
                <th className="px-4 py-3.5">Tahap Sidang</th>
                <th className="px-4 py-3.5">Tanggal</th>
                <th className="px-4 py-3.5">Sesi &amp; Kuota Harian</th>
                <th className="px-4 py-3.5">Status &amp; Catatan</th>
                <th className="px-6 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredConstraints.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                    Belum ada constraint dosen yang cocok dengan filter aktif.
                  </td>
                </tr>
              ) : (
                filteredConstraints.map((item) => {
                  const isItemBlocked = item.statusKetersediaan === "diblokir";
                  return (
                    <tr key={item.id} className="transition-colors hover:bg-slate-50/60">
                      <td className="px-6 py-4 align-top">
                        <p className="font-bold text-slate-900">{item.namaDosen}</p>
                        <p className="font-mono text-[11px] text-slate-500">{item.nip}</p>
                        {item.kepakaran && item.kepakaran !== "-" && (
                          <p className="mt-1 text-[11px] font-medium text-sky-700">
                            {item.kepakaran}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4 align-top whitespace-nowrap">
                        <span className="inline-block rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 font-semibold text-sky-800">
                          {formatTahapLabel(item.tahap)}
                        </span>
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
                        {item.blokirSeharian ? (
                          <span className="inline-block rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 font-semibold text-rose-700">
                            Seharian Penuh Diblokir
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {(item.sesiIds || []).map((sid) => {
                              const spec = SESI_OPTIONS.find((s) => s.id === sid);
                              return (
                                <span
                                  key={sid}
                                  title={spec ? `${spec.label} (${spec.time} WIB)` : `Sesi ${sid}`}
                                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                    isItemBlocked
                                      ? "border-rose-200 bg-rose-50 text-rose-700"
                                      : "border-slate-200 bg-slate-100 text-slate-700"
                                  }`}
                                >
                                  {spec ? `${spec.label} (${spec.time})` : `Sesi ${sid}`}
                                </span>
                              );
                            })}
                          </div>
                        )}
                        {!isItemBlocked && (
                          <p className="mt-1.5 text-[11px] font-semibold text-slate-500">
                            Maksimal {item.maksSesiPerHari} sesi/hari
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4 align-top">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            isItemBlocked
                              ? "border-rose-200 bg-rose-100 text-rose-800"
                              : "border-emerald-200 bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {isItemBlocked ? "Tidak Tersedia" : "Tersedia"}
                        </span>
                        {item.catatan && (
                          <p className="mt-1.5 max-w-xs text-[11px] leading-relaxed text-slate-600">
                            {item.catatan}
                          </p>
                        )}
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
        </div>
      </section>
    </div>
  );
}
