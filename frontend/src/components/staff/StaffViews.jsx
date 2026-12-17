import { useCallback, useEffect, useState } from "react";
import { Calendar, Check, ChevronLeft, ChevronRight, Filter, Plus, RefreshCw, RotateCcw, Search, X } from "lucide-react";
import { authApi } from "../../api/auth.js";
import { DokumenListTable, PdfPreviewModal, useDocumentViewer } from "../DokumenShared.jsx";

const JADWAL_LABEL = {
  jadwal_sempro: "Seminar Proposal",
  jadwal_semhas: "Seminar Hasil",
  jadwal_sidang_akhir: "Sidang Akhir TA",
};

const JADWAL_JENIS_FILTER = {
  jadwal_sempro: "Sempro",
  jadwal_semhas: "Semhas",
  jadwal_sidang_akhir: "Sidang TA",
};

function SectionHeader({ title, subtitle, right }) {
  return (
    <div className="card-shadow flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white px-8 py-5 shadow-xs sm:flex-row sm:items-center">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function AdminJadwalView({
  activeMenu,
  jadwalList = [],
  jadwalLoading = false,
  onRefreshJadwal,
  onOpenGenerateModal,
  onUbahJadwal,
  onBatalkanJadwal,
  onHapusHasilGenerate,
}) {
  const title = JADWAL_LABEL[activeMenu] || "Seminar Proposal";
  const adaAksi = Boolean(onUbahJadwal || onBatalkanJadwal);
  const kolom = adaAksi ? 8 : 7;
  const jenisFilter = JADWAL_JENIS_FILTER[activeMenu] || "Sempro";
  const rows = jadwalList.filter((r) => r.jenis_sidang === jenisFilter);
  // Generate Jadwal berlaku untuk semua jenis: terkunci selama masih ada hasil generate (jenis apa pun)
  // yang belum dinilai/diputuskan
  const generateTerkunci = jadwalList.some((r) => !r.terkunci);

  return (
    <div className="space-y-6">
      <SectionHeader
        title={`Jadwal ${title}`}
        subtitle="Daftar jadwal pelaksanaan seminar dan sidang tugas akhir mahasiswa dari SQL Server."
        right={
          <div className="flex flex-wrap items-center gap-2.5">
            {onRefreshJadwal && (
              <button
                type="button"
                onClick={onRefreshJadwal}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
              >
                <RefreshCw size={14} />
                <span>Segarkan</span>
              </button>
            )}
            {onHapusHasilGenerate && (
              <button
                type="button"
                onClick={() => onHapusHasilGenerate({ jenisSidang: null, title: "Sempro, Semhas, dan Sidang Akhir", rows: jadwalList })}
                disabled={jadwalLoading || jadwalList.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 shadow-xs transition-colors hover:bg-red-50 disabled:opacity-50"
              >
                <span>Hapus Hasil Generate</span>
              </button>
            )}
            {onOpenGenerateModal && (
              <button
                type="button"
                onClick={() => onOpenGenerateModal()}
                disabled={jadwalLoading || generateTerkunci}
                title={generateTerkunci ? "Klik Hapus Hasil Generate dulu sebelum generate lagi" : undefined}
                className="inline-flex items-center gap-2 rounded-xl brand-gradient px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>Generate Jadwal</span>
              </button>
            )}
          </div>
        }
      />


      <div className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-4">Tanggal</th>
                <th className="px-4 py-4">NIM</th>
                <th className="px-4 py-4">Mahasiswa</th>
                <th className="px-4 py-4">Penguji</th>
                <th className="px-4 py-4">Jam Mulai</th>
                <th className="px-4 py-4">Jam Selesai</th>
                <th className="px-6 py-4">Ruangan</th>
                {adaAksi && <th className="px-4 py-4">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {jadwalLoading ? (
                <tr>
                  <td colSpan={kolom} className="px-6 py-8 text-center text-slate-400">
                    Memuat jadwal dari database...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={kolom} className="px-6 py-8 text-center text-slate-400">
                    {`Belum ada jadwal ${title} di database.`}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id_jadwal} className="transition-colors hover:bg-slate-50/60">
                    <td className="px-6 py-4 font-semibold text-slate-900 whitespace-nowrap">{row.tanggal}</td>
                    <td className="px-4 py-4 font-mono font-medium">{row.nim}</td>
                    <td className="px-4 py-4 font-semibold text-slate-800">{row.nama_mahasiswa}</td>
                    <td className="px-4 py-4">{row.dosen_penguji || "-"}</td>
                    <td className="px-4 py-4 whitespace-nowrap">{row.jam_mulai} WIB</td>
                    <td className="px-4 py-4 whitespace-nowrap">{row.jam_selesai} WIB</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-block rounded-md bg-sky-100 px-2.5 py-1 font-semibold text-sky-800">
                        {row.nama_ruangan}
                      </span>
                    </td>
                    {adaAksi && (
                      <td className="px-4 py-4">
                        {row.terkunci ? (
                          <span className="text-[11px] text-slate-400" title="Nilai sudah diinput atau kelulusan sudah diputuskan">
                            Terkunci
                          </span>
                        ) : (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => onUbahJadwal(row)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Ubah
                            </button>
                            <button
                              type="button"
                              onClick={() => onBatalkanJadwal(row)}
                              className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-50"
                            >
                              Batalkan
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
export function AdminDosenView({ dosenList, onOpenAddModal, onOpenKepakaranModal }) {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Dosen Pembimbing"
        subtitle="Daftar dosen pembimbing beserta bidang kepakaran dan jumlah mahasiswa bimbingan."
        right={
          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-2 rounded-xl brand-gradient px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-600"
          >
            <Plus size={16} />
            <span>Tambah Dosen</span>
          </button>
        }
      />

      <div className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-4">Nama Dosen</th>
                <th className="px-4 py-4">NIP</th>
                <th className="px-4 py-4">Bidang Kepakaran</th>
                <th className="px-6 py-4 text-center">Jumlah Mahasiswa Dibimbing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {dosenList.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-slate-400">
                    Belum ada data dosen yang dimuat.
                  </td>
                </tr>
              ) : (
                dosenList.map((d, idx) => {
                  const kepakaranItems = (d.kepakaran || "")
                    .split(",")
                    .map((item) => item.trim())
                    .filter(Boolean);

                  return (
                    <tr key={d.nip || idx} className="transition-colors hover:bg-slate-50/60">
                      <td className="px-6 py-4 font-bold text-slate-900">{d.nama}</td>
                      <td className="px-4 py-4 font-mono">{d.nip}</td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {kepakaranItems.length === 0 ? (
                            <span className="text-slate-400">-</span>
                          ) : (
                            kepakaranItems.map((item) => (
                              <span
                                key={item}
                                className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                              >
                                {item}
                              </span>
                            ))
                          )}
                          {onOpenKepakaranModal && (
                            <button
                              type="button"
                              onClick={() => onOpenKepakaranModal(d)}
                              title={`Tambah bidang kepakaran untuk ${d.nama}`}
                              aria-label={`Tambah bidang kepakaran untuk ${d.nama}`}
                              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-sky-200 bg-sky-50 text-sky-600 transition-colors hover:border-brand-500 hover:bg-brand-600 hover:text-white"
                            >
                              <Plus size={13} strokeWidth={2.5} />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="inline-block rounded-full bg-sky-50 px-3 py-1 font-bold text-sky-800 border border-sky-200">
                          {d.jumlah_bimbingan_aktif ?? d.jumlah_bimbingan ?? 0} Mahasiswa
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
const INITIAL_INPUT_NILAI_FILTERS = {
  jenisSidang: "Sempro",
  scope: "diuji",
  q: "",
  status: [],
  prodi: [],
  angkatan: [],
  page: 1,
  per_page: 10,
};

function statusBadgeClass(statusText) {
  const val = String(statusText || "");
  if (val.startsWith("Lulus ")) return "border-emerald-200 bg-emerald-100 text-emerald-800";
  if (val.startsWith("Tidak Lulus ")) return "border-rose-200 bg-rose-100 text-rose-800";
  if (val.startsWith("Sedang Mengikuti ")) return "border-sky-200 bg-sky-100 text-sky-800";
  return "border-slate-200 bg-slate-100 text-slate-600";
}

function ChipGroup({ label, options, selected, onToggle, onClear, activeClass = "brand-gradient text-white shadow-xs" }) {
  return (
    <div>
      <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={onClear}
          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
            selected.length === 0
              ? "bg-slate-900 text-white shadow-xs"
              : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
          }`}
        >
          Semua
        </button>
        {options.map((opt) => {
          const value = String(opt.value);
          const active = selected.includes(value);
          return (
            <button
              key={value}
              type="button"
              onClick={() => onToggle(value)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                active ? activeClass : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {opt.label ?? value}
              {opt.count !== undefined ? ` (${opt.count})` : ""}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Dashboard Input Nilai (Dosen & Admin Divisi TA).
 * Menampilkan mahasiswa yang diuji oleh dosen login berdasarkan tabel Jadwal + Menguji,
 * dilengkapi pencarian NIM/nama dan slicer status/prodi/angkatan. Nilai disimpan ke Detail_Nilai.
 */
export function AdminNilaiView({ onNotify, isRoleAdminTA = false, currentUser = null }) {
  const hasNip = Boolean(currentUser?.nip);
  const [filters, setFilters] = useState(() => ({
    ...INITIAL_INPUT_NILAI_FILTERS,
    scope: isRoleAdminTA && !hasNip ? "semua" : "diuji",
  }));
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({
    current_page: 1,
    per_page: 10,
    total: 0,
    last_page: 1,
    facets: { prodis: [], angkatans: [], statuses: [] },
  });
  const [loading, setLoading] = useState(false);
  const [drafts, setDrafts] = useState({});
  const [savingNim, setSavingNim] = useState(null);

  const loadList = useCallback(
    async (active) => {
      setLoading(true);
      try {
        const res = await authApi.getInputNilaiList({
          jenis_sidang: active.jenisSidang,
          scope: isRoleAdminTA ? active.scope : "",
          q: active.q.trim(),
          status: active.status.join(","),
          prodi: active.prodi.join(","),
          angkatan: active.angkatan.join(","),
          page: active.page,
          per_page: active.per_page,
        });
        setRows(Array.isArray(res?.data) ? res.data : []);
        if (res?.meta) setMeta(res.meta);
        setDrafts({});
      } catch (err) {
        setRows([]);
        if (onNotify) onNotify(err?.message || "Gagal memuat daftar mahasiswa untuk input nilai.");
      } finally {
        setLoading(false);
      }
    },
    [onNotify, isRoleAdminTA]
  );

  useEffect(() => {
    const timer = setTimeout(() => loadList(filters), filters.q ? 300 : 0);
    return () => clearTimeout(timer);
  }, [filters, loadList]);

  const updateFilter = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch, page: patch.page !== undefined ? patch.page : 1 }));
  };

  const resetSlicers = () => {
    setFilters((prev) => ({
      ...INITIAL_INPUT_NILAI_FILTERS,
      jenisSidang: prev.jenisSidang,
      scope: prev.scope,
      per_page: prev.per_page,
    }));
  };

  const handleSave = async (row) => {
    if (savingNim) return;
    const raw = drafts[row.nim] ?? (row.nilai_saya ?? "");
    const value = Number(String(raw).replace(",", "."));
    if (String(raw).trim() === "" || !Number.isFinite(value) || value < 0 || value > 100) {
      if (onNotify) onNotify("Nilai harus berupa angka 0 - 100.");
      return;
    }
    setSavingNim(row.nim);
    try {
      const res = await authApi.saveNilai(row.nim, { jenis_sidang: filters.jenisSidang, nilai: value });
      if (onNotify) onNotify(res?.message || `Nilai ${row.nama} berhasil disimpan.`);
      await loadList(filters);
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal menyimpan nilai.");
    } finally {
      setSavingNim(null);
    }
  };

  const jenisSidang = filters.jenisSidang;
  const tahapLabel = { Sempro: "Sempro", Semhas: "Semhas", "Sidang TA": "Sidang Akhir" }[jenisSidang] || jenisSidang;
  const currentPage = meta?.current_page || 1;
  const lastPage = meta?.last_page || 1;
  const total = meta?.total ?? rows.length;
  const visiblePages = getVisiblePages(currentPage, lastPage);
  const hasActiveFilter =
    Boolean(filters.q) || filters.status.length > 0 || filters.prodi.length > 0 || filters.angkatan.length > 0;
  const pageBtn =
    "flex h-8 min-w-8 items-center justify-center rounded-lg border border-slate-200 px-2.5 text-xs font-semibold transition";
  const scopeIsDiuji = (meta?.scope || filters.scope) === "diuji";

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Input Nilai Tugas Akhir"
        subtitle={
          scopeIsDiuji
            ? "Daftar mahasiswa yang Anda uji berdasarkan tabel jadwal sidang. Isi nilai 0-100 lalu tekan Simpan."
            : "Daftar seluruh mahasiswa yang sudah mendaftar sidang. Nilai hanya dapat diisi untuk mahasiswa yang Anda uji."
        }
        right={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-bold text-sky-800">
              Total: {total} Mahasiswa
            </span>
            <button
              type="button"
              onClick={() => loadList(filters)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
            >
              <RefreshCw size={14} />
              <span>Segarkan</span>
            </button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex gap-1.5 rounded-xl bg-slate-200/60 p-1.5 shadow-inner">
          {[
            { value: "Sempro", label: "Nilai Sempro" },
            { value: "Semhas", label: "Nilai Semhas" },
            { value: "Sidang TA", label: "Nilai Sidang Akhir" },
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => updateFilter({ jenisSidang: tab.value, status: [] })}
              className={`rounded-lg px-5 py-2 text-xs font-semibold transition-colors ${
                jenisSidang === tab.value ? "brand-gradient text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {isRoleAdminTA && hasNip && (
          <div className="inline-flex gap-1.5 rounded-xl bg-slate-200/60 p-1.5 shadow-inner">
            {[
              { value: "diuji", label: "Mahasiswa yang Saya Uji" },
              { value: "semua", label: "Semua Mahasiswa Terdaftar" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateFilter({ scope: opt.value })}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                  filters.scope === opt.value ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {!hasNip && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          Akun Anda belum terhubung dengan NIP dosen (tabel Menjabat), sehingga daftar ditampilkan dalam mode baca saja.
        </div>
      )}

      <section className="card-shadow space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-brand-600" />
            <h2 className="text-sm font-bold text-slate-900">Cari & Slicer Mahasiswa</h2>
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetSlicers}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100"
            >
              <RotateCcw size={13} />
              <span>Reset Slicer</span>
            </button>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-3">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Cari Mahasiswa (Nama / NIM)
            </label>
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={filters.q}
                onChange={(e) => updateFilter({ q: e.target.value })}
                placeholder="Ketik nama atau NIM mahasiswa..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-8 text-xs text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-sky-500/10"
              />
              {filters.q && (
                <button
                  type="button"
                  onClick={() => updateFilter({ q: "" })}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Baris per Halaman
            </label>
            <select
              value={filters.per_page}
              onChange={(e) => updateFilter({ per_page: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-brand-500"
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n} baris
                </option>
              ))}
            </select>
          </div>
        </div>

        <ChipGroup
          label="Slicer Status Sidang"
          options={(meta?.facets?.statuses || []).map((s) => ({ value: s.value, count: s.count }))}
          selected={filters.status}
          onToggle={(v) => updateFilter({ status: toggleArrayValue(filters.status, v) })}
          onClear={() => updateFilter({ status: [] })}
        />

        <div className="grid gap-4 border-t border-slate-100 pt-3 md:grid-cols-2">
          <ChipGroup
            label="Slicer Program Studi"
            options={(meta?.facets?.prodis || []).map((p) => ({ value: p }))}
            selected={filters.prodi}
            onToggle={(v) => updateFilter({ prodi: toggleArrayValue(filters.prodi, v) })}
            onClear={() => updateFilter({ prodi: [] })}
            activeClass="bg-brand-900 text-white shadow-xs"
          />
          <ChipGroup
            label="Slicer Angkatan"
            options={(meta?.facets?.angkatans || []).map((a) => ({ value: String(a) }))}
            selected={filters.angkatan}
            onToggle={(v) => updateFilter({ angkatan: toggleArrayValue(filters.angkatan, v) })}
            onClear={() => updateFilter({ angkatan: [] })}
          />
        </div>
      </section>

      <div className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-4">Mahasiswa</th>
                <th className="px-4 py-4">Jadwal {tahapLabel}</th>
                <th className="px-4 py-4 text-center">Status</th>
                <th className="px-4 py-4 text-center">Rata-rata</th>
                <th className="px-4 py-4 text-center">Nilai Anda</th>
                <th className="px-6 py-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                    Memuat daftar mahasiswa...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                    {hasActiveFilter
                      ? "Tidak ada mahasiswa yang cocok dengan pencarian / slicer."
                      : scopeIsDiuji
                      ? `Belum ada mahasiswa ${tahapLabel} yang Anda uji pada tabel jadwal.`
                      : `Belum ada mahasiswa yang terdaftar ${tahapLabel}.`}
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const isSaving = savingNim === row.nim;
                  const draftVal = drafts[row.nim];
                  const inputVal = draftVal !== undefined ? draftVal : row.nilai_saya ?? "";
                  const dirty = draftVal !== undefined && String(draftVal) !== String(row.nilai_saya ?? "");
                  const lockReason = !hasNip
                    ? "Akun tidak terhubung ke NIP dosen"
                    : !row.is_penguji
                    ? "Anda bukan penguji mahasiswa ini"
                    : !row.can_edit
                    ? "Status sudah diputuskan, nilai dikunci"
                    : "";

                  return (
                    <tr key={`${row.nim}-${jenisSidang}`} className="transition-colors hover:bg-slate-50/60">
                      <td className="px-6 py-4">
                        <span className="block font-bold text-slate-900">{row.nama}</span>
                        <span className="font-mono text-[11px] text-slate-500">{row.nim}</span>
                        <span className="mt-0.5 block text-[11px] text-slate-400">
                          {row.prodi || "-"} · {row.tahun_masuk || "-"}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        {row.jadwal ? (
                          <div className="space-y-0.5">
                            <span className="block font-semibold text-slate-800">{row.jadwal.tanggal}</span>
                            <span className="block text-[11px] text-slate-500">
                              {row.jadwal.jam_mulai} - {row.jadwal.jam_selesai} WIB
                              {row.jadwal.nama_ruangan ? ` · ${row.jadwal.nama_ruangan}` : ""}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">Belum dijadwalkan</span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full border px-3 py-0.5 text-[11px] font-semibold ${statusBadgeClass(
                            row.status
                          )}`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center whitespace-nowrap">
                        {row.rata_rata !== null && row.rata_rata !== undefined ? (
                          <span className="font-bold text-slate-800">{Number(row.rata_rata).toFixed(2)}</span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                        <span className="block text-[10px] text-slate-400">{row.jumlah_nilai} dosen menilai</span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          placeholder="0-100"
                          value={inputVal}
                          disabled={Boolean(lockReason) || isSaving}
                          title={lockReason || undefined}
                          onChange={(e) => setDrafts((prev) => ({ ...prev, [row.nim]: e.target.value }))}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !lockReason) handleSave(row);
                          }}
                          className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-center text-xs font-semibold outline-none focus:border-brand-500 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                        />
                      </td>
                      <td className="px-6 py-4 text-center">
                        {lockReason ? (
                          <span className="text-[11px] text-slate-400">{lockReason}</span>
                        ) : (
                          <button
                            type="button"
                            disabled={isSaving || (!dirty && row.nilai_saya !== null)}
                            onClick={() => handleSave(row)}
                            className="inline-flex items-center gap-1 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sky-600 disabled:opacity-50"
                          >
                            <Check size={12} />
                            <span>{isSaving ? "Menyimpan..." : row.nilai_saya !== null ? "Perbarui" : "Simpan"}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4">
          <span className="text-xs text-slate-500">
            Menampilkan {rows.length} dari {total} mahasiswa · Halaman {currentPage} dari {lastPage}
          </span>
          <nav aria-label="Halaman Input Nilai" className="flex gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => updateFilter({ page: currentPage - 1 })}
              className={`${pageBtn} bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40`}
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft size={14} />
            </button>
            {visiblePages.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => updateFilter({ page: p })}
                className={`${pageBtn} ${
                  p === currentPage ? "border-brand-500 brand-gradient text-white" : "bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {p}
              </button>
            ))}
            <button
              type="button"
              disabled={currentPage >= lastPage}
              onClick={() => updateFilter({ page: currentPage + 1 })}
              className={`${pageBtn} bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40`}
              aria-label="Halaman berikutnya"
            >
              <ChevronRight size={14} />
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
}
function getVisiblePages(currentPage, lastPage) {
  const pages = [];
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(lastPage, start + 4);
  const adjustedStart = Math.max(1, end - 4);
  for (let i = adjustedStart; i <= end; i += 1) {
    pages.push(i);
  }
  return pages;
}

function toggleArrayValue(list, value) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function AdminAuditLogView({
  auditLogs = [],
  auditMeta = { current_page: 1, per_page: 10, total: 0, last_page: 1, facets: { actions: [], targets: [] } },
  auditFilters = { page: 1, per_page: 10, email: "", aksi: [], target: [], start_date: "", end_date: "" },
  auditLoading = false,
  onUpdateFilters,
  onResetFilters,
  onRefresh,
}) {
  const actions = auditMeta?.facets?.actions || [];
  const targets = auditMeta?.facets?.targets || [];
  const currentPage = auditMeta?.current_page || 1;
  const lastPage = auditMeta?.last_page || 1;
  const total = auditMeta?.total ?? auditLogs.length;

  const hasActiveFilter =
    Boolean(auditFilters.email) ||
    auditFilters.aksi.length > 0 ||
    auditFilters.target.length > 0 ||
    Boolean(auditFilters.start_date) ||
    Boolean(auditFilters.end_date);

  const visiblePages = getVisiblePages(currentPage, lastPage);
  const pageBtn =
    "flex h-8 min-w-8 items-center justify-center rounded-lg border border-slate-200 px-2.5 text-xs font-semibold transition";

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Riwayat Audit Log"
        subtitle="Mencatat aktivitas login, registrasi, pengajuan bimbingan, pesan, dan perubahan data via DB Trigger."
        right={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-bold text-sky-800">
              Total: {total} Log
            </span>
            <button
              type="button"
              onClick={onRefresh}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
            >
              Segarkan Log
            </button>
          </div>
        }
      />

      {/* Panel Slicer */}
      <section className="card-shadow space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-brand-600" />
            <h2 className="text-sm font-bold text-slate-900">Slicer Audit Log</h2>
            <span className="text-xs text-slate-400">
              (Klik satu atau beberapa chip untuk memfilter tabel)
            </span>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100"
            >
              <RotateCcw size={13} />
              <span>Reset Slicer</span>
            </button>
          )}
        </div>

        {/* Baris 1: Pencarian Email, Rentang Tanggal, Per Halaman */}
        <div className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Pengguna (Email)
            </label>
            <div className="relative">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={auditFilters.email}
                onChange={(e) => onUpdateFilters({ email: e.target.value, page: 1 })}
                placeholder="Cari email pengguna (contoh: dwi@gmail.com)..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-8 text-xs text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-sky-500/10"
              />
              {auditFilters.email && (
                <button
                  type="button"
                  onClick={() => onUpdateFilters({ email: "", page: 1 })}
                  aria-label="Hapus pencarian email"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={auditFilters.start_date}
              onChange={(e) => onUpdateFilters({ start_date: e.target.value, page: 1 })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-brand-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Sampai
              </label>
              <input
                type="date"
                value={auditFilters.end_date}
                onChange={(e) => onUpdateFilters({ end_date: e.target.value, page: 1 })}
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Baris
              </label>
              <select
                value={auditFilters.per_page}
                onChange={(e) =>
                  onUpdateFilters({ per_page: Number(e.target.value), page: 1 })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-brand-500"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>
        </div>

        {/* Baris 2: Slicer Jenis Aksi */}
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Slicer Jenis Aksi
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onUpdateFilters({ aksi: [], page: 1 })}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                auditFilters.aksi.length === 0
                  ? "bg-slate-900 text-white shadow-xs"
                  : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              Semua Aksi
            </button>
            {actions.map((actionName) => {
              const active = auditFilters.aksi.includes(actionName);
              const isSuccess = actionName.includes("SUCCESS") || actionName.includes("APPROVED");
              const isFailed = actionName.includes("FAILED") || actionName.includes("DELETED");
              const activeClass = isSuccess
                ? "bg-emerald-600 text-white shadow-xs"
                : isFailed
                ? "bg-rose-600 text-white shadow-xs"
                : "brand-gradient text-white shadow-xs";

              return (
                <button
                  key={actionName}
                  type="button"
                  onClick={() =>
                    onUpdateFilters({
                      aksi: toggleArrayValue(auditFilters.aksi, actionName),
                      page: 1,
                    })
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? activeClass
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {actionName}
                </button>
              );
            })}
          </div>
        </div>

        {/* Baris 3: Slicer Tabel Target */}
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Slicer Target Data
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onUpdateFilters({ target: [], page: 1 })}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                auditFilters.target.length === 0
                  ? "bg-slate-900 text-white shadow-xs"
                  : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              Semua Target
            </button>
            {targets.map((targetName) => {
              const active = auditFilters.target.includes(targetName);
              return (
                <button
                  key={targetName}
                  type="button"
                  onClick={() =>
                    onUpdateFilters({
                      target: toggleArrayValue(auditFilters.target, targetName),
                      page: 1,
                    })
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-brand-900 text-white shadow-xs"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {targetName}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tabel Data */}
      <div className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-3.5">Waktu</th>
                <th className="px-4 py-3.5">Pengguna</th>
                <th className="px-4 py-3.5">Aksi</th>
                <th className="px-4 py-3.5">Target</th>
                <th className="px-4 py-3.5">Alamat IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {auditLoading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                    Memuat riwayat audit log...
                  </td>
                </tr>
              ) : auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                    Tidak ada catatan audit log yang cocok dengan slicer yang dipilih.
                  </td>
                </tr>
              ) : (
                auditLogs.map((log, index) => (
                  <tr key={log.log_id || index} className="transition-colors hover:bg-slate-50/60">
                    <td className="px-4 py-3.5 font-mono text-slate-500 whitespace-nowrap">
                      {new Date(log.waktu_dibuat).toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-slate-900">{log.user_email}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                          log.jenis_aksi.includes("SUCCESS") || log.jenis_aksi.includes("APPROVED")
                            ? "bg-emerald-100 text-emerald-800"
                            : log.jenis_aksi.includes("FAILED") || log.jenis_aksi.includes("DELETED")
                            ? "bg-red-100 text-red-800"
                            : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {log.jenis_aksi}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-600">
                      {log.tabel_target || "-"} ({log.id_target || "-"})
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-500 whitespace-nowrap">
                      {log.alamat_ip}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4">
          <span className="text-xs text-slate-500">
            Menampilkan {auditLogs.length} dari {total} log · Halaman {currentPage} dari {lastPage}
          </span>
          <nav aria-label="Halaman Audit Log" className="flex gap-1.5">
            <button
              type="button"
              className={`${pageBtn} text-slate-400 disabled:opacity-40`}
              disabled={currentPage <= 1}
              onClick={() => onUpdateFilters({ page: currentPage - 1 })}
              aria-label="Sebelumnya"
            >
              <ChevronLeft size={15} />
            </button>
            {visiblePages.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onUpdateFilters({ page: n })}
                className={`${pageBtn} ${
                  n === currentPage
                    ? "border-brand-500 brand-gradient text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              className={`${pageBtn} text-slate-400 disabled:opacity-40`}
              disabled={currentPage >= lastPage}
              onClick={() => onUpdateFilters({ page: currentPage + 1 })}
              aria-label="Berikutnya"
            >
              <ChevronRight size={15} />
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
}

export function DosenJadwalView({
  jadwalList = [],
  jadwalLoading = false,
  onRefreshJadwal,
  onOpenReschedule,
  menungguIds = new Set(),
}) {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Jadwal Ujian & Sidang"
        subtitle="Daftar jadwal seminar dan sidang tugas akhir di mana Anda bertugas sebagai penguji atau pembimbing."
        right={
          onRefreshJadwal && (
            <button
              type="button"
              onClick={onRefreshJadwal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
            >
              <RefreshCw size={14} />
              <span>Segarkan</span>
            </button>
          )
        }
      />

      <div className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-4">Tanggal</th>
                <th className="px-4 py-4">Jenis</th>
                <th className="px-4 py-4">NIM / Mahasiswa</th>
                <th className="px-4 py-4">Penguji</th>
                <th className="px-4 py-4">Jam Mulai</th>
                <th className="px-4 py-4">Jam Selesai</th>
                <th className="px-4 py-4">Ruangan</th>
                <th className="px-6 py-4 text-center">Perubahan Jadwal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {jadwalLoading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-slate-400">
                    Memuat jadwal menguji Anda...
                  </td>
                </tr>
              ) : jadwalList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-slate-400">
                    Belum ada jadwal sidang di mana Anda ditugaskan sebagai penguji.
                  </td>
                </tr>
              ) : (
                jadwalList.map((row) => (
                  <tr key={row.id_jadwal} className="transition-colors hover:bg-slate-50/60">
                    <td className="px-6 py-4 font-semibold text-slate-900 whitespace-nowrap">{row.tanggal}</td>
                    <td className="px-4 py-4 whitespace-nowrap">{row.jenis_sidang}</td>
                    <td className="px-4 py-4">
                      <span className="block font-semibold text-slate-900">{row.nama_mahasiswa}</span>
                      <span className="font-mono text-[11px] text-slate-400">{row.nim}</span>
                    </td>
                    <td className="px-4 py-4">{row.dosen_penguji || "-"}</td>
                    <td className="px-4 py-4 whitespace-nowrap">{row.jam_mulai} WIB</td>
                    <td className="px-4 py-4 whitespace-nowrap">{row.jam_selesai} WIB</td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="inline-block rounded-md bg-sky-100 px-2.5 py-1 font-semibold text-sky-800">
                        {row.nama_ruangan}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      {row.terkunci ? (
                        <span className="text-[11px] text-slate-400" title="Nilai sudah diinput atau kelulusan sudah diputuskan">
                          Terkunci
                        </span>
                      ) : menungguIds.has(row.id_jadwal) ? (
                        <span className="inline-block rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                          Menunggu admin
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenReschedule && onOpenReschedule(row)}
                          className="rounded-lg bg-orange-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-orange-800"
                        >
                          Ajukan Perubahan
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
export function DosenBimbinganView({
  approvedStudents,
  pendingRequests,
  approvingNim,
  onTerimaPersetujuan,
  onOpenPembatalan,
  onRefreshBimbingan,
}) {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Mahasiswa Bimbingan"
        subtitle="Mahasiswa ke-1 s.d. ke-10 otomatis masuk ke Tabel 1; jika Tabel 1 sudah terisi 10, pengajuan berikutnya masuk ke Tabel 2."
        right={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs font-bold text-emerald-800">
              Kuota Otomatis: {Math.min(approvedStudents.length, 10)} / 10 · Total Aktif: {approvedStudents.length}
            </span>
            {onRefreshBimbingan && (
              <button
                type="button"
                onClick={onRefreshBimbingan}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
              >
                Segarkan
              </button>
            )}
          </div>
        }
      />

      {/* Tabel 1 */}
      <div className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">
            Tabel 1 — Daftar Mahasiswa Bimbingan Aktif
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Otomatis terisi saat jumlah baris pada Tabel 1 masih kurang dari atau sama dengan 10, serta bertambah saat dosen menyetujui mahasiswa dari Tabel 2.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-4">Nama Mahasiswa</th>
                <th className="px-4 py-4">NIM</th>
                <th className="px-4 py-4">Angkatan</th>
                <th className="px-4 py-4">Program Studi</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-6 py-4 text-center">Pembatalan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {approvedStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                    Belum ada mahasiswa bimbingan aktif.
                  </td>
                </tr>
              ) : (
                approvedStudents.map((s) => (
                  <tr key={s.nim} className="transition-colors hover:bg-slate-50/60">
                    <td className="px-6 py-4 font-bold text-slate-900">{s.nama}</td>
                    <td className="px-4 py-4 font-mono font-medium">{s.nim}</td>
                    <td className="px-4 py-4">{s.angkatan || "-"}</td>
                    <td className="px-4 py-4">{s.prodi || "-"}</td>
                    <td className="px-4 py-4">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 whitespace-nowrap">
                        <Check size={12} /> Bimbingan Aktif
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        type="button"
                        onClick={() => onOpenPembatalan && onOpenPembatalan(s)}
                        className="rounded-lg bg-orange-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-orange-800"
                      >
                        Pembatalan
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabel 2 */}
      <div className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900">
            Tabel 2 — Antrean Permohonan Persetujuan Mahasiswa
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Mahasiswa yang mengajukan setelah Tabel 1 terisi 10, menunggu persetujuan Anda untuk masuk ke Tabel 1.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-4">Nama Mahasiswa</th>
                <th className="px-4 py-4">NIM</th>
                <th className="px-4 py-4">Angkatan</th>
                <th className="px-4 py-4">Program Studi</th>
                <th className="px-6 py-4 text-center">Terima Persetujuan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {pendingRequests.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                    Tidak ada antrean permohonan baru.
                  </td>
                </tr>
              ) : (
                pendingRequests.map((reqItem) => {
                  const isApproving = approvingNim === reqItem.nim;
                  return (
                    <tr key={reqItem.nim} className="transition-colors hover:bg-slate-50/60">
                      <td className="px-6 py-4 font-bold text-slate-900">{reqItem.nama}</td>
                      <td className="px-4 py-4 font-mono font-medium">{reqItem.nim}</td>
                      <td className="px-4 py-4">{reqItem.angkatan || "-"}</td>
                      <td className="px-4 py-4">{reqItem.prodi || "-"}</td>
                      <td className="px-6 py-4 text-center">
                        <button
                          type="button"
                          disabled={isApproving}
                          onClick={() => onTerimaPersetujuan(reqItem)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors ${
                            isApproving
                              ? "bg-slate-300 cursor-not-allowed"
                              : "bg-emerald-600 hover:bg-emerald-700"
                          }`}
                        >
                          <Check size={14} />
                          <span>{isApproving ? "Memproses..." : "Terima Persetujuan"}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const DOC_STATUS_OPTIONS = [
  { id: "all", label: "Semua" },
  { id: "pending", label: "Menunggu Review" },
  { id: "approve", label: "Approved" },
  { id: "reject", label: "Ditolak" },
];
const DOC_PAGE_SIZES = [5, 10, 20, 50];

function docStatusKey(doc) {
  const v = String(doc?.status || "").trim().toLowerCase();
  if (v === "approve" || v === "approved") return "approve";
  if (v === "reject" || v === "rejected") return "reject";
  return "pending";
}

/** Paginasi ringan untuk tabel dokumen (sisi klien). */
function usePagedList(list, pageSize, resetKey) {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [resetKey, pageSize]);
  const lastPage = Math.max(1, Math.ceil(list.length / pageSize));
  const current = Math.min(page, lastPage);
  const start = (current - 1) * pageSize;
  return { page: current, lastPage, setPage, total: list.length, start, items: list.slice(start, start + pageSize) };
}

function DocPager({ pager }) {
  if (pager.total === 0) return null;
  const from = pager.start + 1;
  const to = Math.min(pager.start + pager.items.length, pager.total);
  const btn = "inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
      <p className="text-xs text-slate-500">
        Menampilkan <span className="font-semibold text-slate-700">{from}–{to}</span> dari{" "}
        <span className="font-semibold text-slate-700">{pager.total}</span> berkas
      </p>
      {pager.lastPage > 1 && (
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Halaman sebelumnya" disabled={pager.page <= 1}
            onClick={() => pager.setPage(pager.page - 1)} className={`${btn} border-slate-200 bg-white text-slate-600 hover:bg-slate-100`}>
            <ChevronLeft size={15} />
          </button>
          {getVisiblePages(pager.page, pager.lastPage).map((n) => (
            <button key={n} type="button" onClick={() => pager.setPage(n)} aria-current={n === pager.page ? "page" : undefined}
              className={`${btn} ${n === pager.page ? "brand-gradient border-transparent text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"}`}>
              {n}
            </button>
          ))}
          <button type="button" aria-label="Halaman berikutnya" disabled={pager.page >= pager.lastPage}
            onClick={() => pager.setPage(pager.page + 1)} className={`${btn} border-slate-200 bg-white text-slate-600 hover:bg-slate-100`}>
            <ChevronRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

export function StaffDokumenView({ isRoleAdminTA = false, onNotify }) {
  const [activeTab, setActiveTab] = useState("pendaftaran");
  const [sidangFilter, setSidangFilter] = useState("all");
  const [docSearch, setDocSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [jenisBerkasFilter, setJenisBerkasFilter] = useState("all");
  const [pageSize, setPageSize] = useState(10);
  const [pendaftaranDocs, setPendaftaranDocs] = useState([]);
  const [rekognisiDocs, setRekognisiDocs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [updatingStatusDokumenId, setUpdatingStatusDokumenId] = useState(null);
  const [updatingStatusRekognisiId, setUpdatingStatusRekognisiId] = useState(null);
  const viewer = useDocumentViewer(onNotify);

  const loadAllDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const [pendRes, rekRes] = await Promise.all([
        authApi.getDokumenPendaftaranList(),
        authApi.getDokumenRekognisiList(),
      ]);
      if (Array.isArray(pendRes?.data)) setPendaftaranDocs(pendRes.data);
      if (Array.isArray(rekRes?.data)) setRekognisiDocs(rekRes.data);
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal memuat dokumen mahasiswa.");
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadAllDocuments();
  }, [loadAllDocuments]);

  const getPendaftaranActionKey = (doc) =>
    `pendaftaran-${doc?.jenis_sidang || ""}-${doc?.id_dokumen ?? ""}`;
  const getRekognisiActionKey = (doc) => `rekognisi--${doc?.id_rekognisi ?? ""}`;

  const handleDeletePendaftaran = async (doc) => {
    setDeletingId(getPendaftaranActionKey(doc));
    try {
      const res = await authApi.deleteDokumenPendaftaran(doc.id_dokumen, doc.jenis_sidang);
      await loadAllDocuments();
      if (onNotify) onNotify(res?.message || "Dokumen pendaftaran berhasil dihapus.");
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal menghapus dokumen pendaftaran.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteRekognisi = async (doc) => {
    setDeletingId(getRekognisiActionKey(doc));
    try {
      const res = await authApi.deleteDokumenRekognisi(doc.id_rekognisi);
      await loadAllDocuments();
      if (onNotify) onNotify(res?.message || "Dokumen rekognisi berhasil dihapus.");
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal menghapus dokumen rekognisi.");
    } finally {
      setDeletingId(null);
    }
  };

  const runStatusUpdate = async ({ setUpdating, id, apiCall, fallbackMsg }) => {
    setUpdating(id);
    try {
      const res = await apiCall();
      await loadAllDocuments();
      if (onNotify) onNotify(res?.message || fallbackMsg);
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal memperbarui status dokumen.");
    } finally {
      setUpdating(null);
    }
  };

  const handleUpdateDokumenPendaftaranStatus = async (doc, nextStatus) => {
    if (!doc?.id_dokumen || !doc?.jenis_sidang || updatingStatusDokumenId) return;
    await runStatusUpdate({
      setUpdating: setUpdatingStatusDokumenId,
      id: getPendaftaranActionKey(doc),
      apiCall: () => authApi.updateDokumenPendaftaranStatus(doc.id_dokumen, nextStatus, doc.jenis_sidang),
      fallbackMsg: `Status dokumen ${doc.nim} diperbarui menjadi "${nextStatus}".`,
    });
  };

  const handleUpdateRekognisiStatus = async (doc, nextStatus) => {
    if (!doc?.id_rekognisi || updatingStatusRekognisiId) return;
    await runStatusUpdate({
      setUpdating: setUpdatingStatusRekognisiId,
      id: getRekognisiActionKey(doc),
      apiCall: () => authApi.updateRekognisiStatus(doc.id_rekognisi, nextStatus),
      fallbackMsg: `Status rekognisi ${doc.nim} diperbarui menjadi "${nextStatus}".`,
    });
  };

  const isTurnitinDoc = (doc) =>
    String(doc?.jenis_dokumen || "").toLowerCase().includes("turnitin");
  // Dokumen Semhas kini tersimpan di tabel tersendiri (jenis_sidang "Semhas"); label lama "(Semhas)" di tabel Sempro tetap dikenali.
  const isSemhasDoc = (doc) =>
    doc?.jenis_sidang === "Semhas" || String(doc?.jenis_dokumen || "").toLowerCase().includes("semhas");

  const matchesSidangFilter = (doc, filter) => {
    if (filter === "all") return true;
    if (filter === "semhas") return isSemhasDoc(doc);
    if (filter === "sempro") return doc?.jenis_sidang === "Sempro" && !isSemhasDoc(doc);
    if (filter === "sidang_ta") return doc?.jenis_sidang === "Sidang TA";
    return true;
  };

  const filterOptions = [
    { id: "all", label: "Semua", count: pendaftaranDocs.length },
    {
      id: "sempro",
      label: "Sempro",
      count: pendaftaranDocs.filter((d) => matchesSidangFilter(d, "sempro")).length,
    },
    {
      id: "semhas",
      label: "Semhas",
      count: pendaftaranDocs.filter((d) => matchesSidangFilter(d, "semhas")).length,
    },
    {
      id: "sidang_ta",
      label: "Sidang TA",
      count: pendaftaranDocs.filter((d) => matchesSidangFilter(d, "sidang_ta")).length,
    },
  ];

  const searchTerm = docSearch.trim().toLowerCase();
  const matchesSlicer = (doc) => {
    if (statusFilter !== "all" && docStatusKey(doc) !== statusFilter) return false;
    if (!searchTerm) return true;
    return [doc?.nama_mahasiswa, doc?.nim, doc?.nama_file]
      .some((v) => String(v || "").toLowerCase().includes(searchTerm));
  };

  const sidangFilteredDocs = pendaftaranDocs.filter((doc) => matchesSidangFilter(doc, sidangFilter));
  const filteredPendaftaranDocs = sidangFilteredDocs.filter(matchesSlicer);
  const statusCount = (id) =>
    sidangFilteredDocs.filter((d) => id === "all" || docStatusKey(d) === id).length;
  const berkasPendaftaranDocs = filteredPendaftaranDocs.filter((doc) => !isTurnitinDoc(doc));
  const berkasTurnitinDocs = filteredPendaftaranDocs.filter(isTurnitinDoc);
  const filteredRekognisiDocs = rekognisiDocs.filter(matchesSlicer);

  const slicerKey = `${activeTab}|${sidangFilter}|${statusFilter}|${searchTerm}|${jenisBerkasFilter}`;
  const pagerPendaftaran = usePagedList(berkasPendaftaranDocs, pageSize, slicerKey);
  const pagerTurnitin = usePagedList(berkasTurnitinDocs, pageSize, slicerKey);
  const pagerDosen = usePagedList(filteredPendaftaranDocs, pageSize, slicerKey);
  const pagerRekognisi = usePagedList(filteredRekognisiDocs, pageSize, slicerKey);
  const hasSlicer = Boolean(searchTerm) || statusFilter !== "all" || jenisBerkasFilter !== "all";
  const emptyFiltered = hasSlicer ? "Tidak ada berkas yang cocok dengan filter." : null;
  const resetSlicer = () => {
    setDocSearch("");
    setStatusFilter("all");
    setJenisBerkasFilter("all");
  };
  const chipCls = (active) =>
    `rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
      active ? "brand-gradient text-white shadow-xs" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
    }`;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Berkas & Dokumen Mahasiswa"
        subtitle={
          isRoleAdminTA
            ? "Seluruh berkas pendaftaran sidang, berkas Turnitin, dan bukti rekognisi mahasiswa dari folder uploads server."
            : "Berkas pendaftaran dan bukti rekognisi milik mahasiswa bimbingan atau ujian Anda."
        }
        right={
          <button
            type="button"
            onClick={loadAllDocuments}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <RefreshCw size={14} />
            <span>Segarkan</span>
          </button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1.5 rounded-xl bg-slate-200/60 p-1.5 shadow-inner">
          <button
            type="button"
            onClick={() => setActiveTab("pendaftaran")}
            className={`rounded-lg px-5 py-2 text-xs font-semibold transition-colors ${
              activeTab === "pendaftaran"
                ? "brand-gradient text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Dokumen Pendaftaran ({pendaftaranDocs.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("rekognisi")}
            className={`rounded-lg px-5 py-2 text-xs font-semibold transition-colors ${
              activeTab === "rekognisi"
                ? "brand-gradient text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Dokumen Rekognisi ({rekognisiDocs.length})
          </button>
        </div>

        {activeTab === "pendaftaran" && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 shadow-xs">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <Filter size={13} className="text-brand-600" />
              <span>Filter:</span>
            </span>
            {filterOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSidangFilter(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  sidangFilter === opt.id
                    ? "brand-gradient text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {opt.label} ({opt.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Slicer: cari, status, jenis berkas, jumlah baris */}
      <section className="card-shadow rounded-2xl border border-slate-200/90 bg-white px-5 py-4 shadow-xs">
        <div className="flex flex-wrap items-end gap-4">
          <label className="min-w-[240px] flex-1">
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Cari Mahasiswa / File
            </span>
            <span className="relative block">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                placeholder="Nama, NIM, atau nama file..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 outline-none transition-colors placeholder:text-slate-400 focus:border-brand-500 focus:bg-white"
              />
            </span>
          </label>

          <label>
            <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">Baris per halaman</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-brand-500 focus:bg-white"
            >
              {DOC_PAGE_SIZES.map((n) => (
                <option key={n} value={n}>{n} baris</option>
              ))}
            </select>
          </label>

          {hasSlicer && (
            <button
              type="button"
              onClick={resetSlicer}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw size={13} />
              Reset Filter
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">Status Berkas</p>
            <div className="flex flex-wrap gap-1.5">
              {DOC_STATUS_OPTIONS.map((opt) => (
                <button key={opt.id} type="button" onClick={() => setStatusFilter(opt.id)} className={chipCls(statusFilter === opt.id)}>
                  {opt.label}
                  {activeTab === "pendaftaran" && ` (${statusCount(opt.id)})`}
                </button>
              ))}
            </div>
          </div>

          {activeTab === "pendaftaran" && isRoleAdminTA && (
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">Jenis Berkas</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "all", label: "Semua" },
                  { id: "pendaftaran", label: `Pendaftaran (${berkasPendaftaranDocs.length})` },
                  { id: "turnitin", label: `Turnitin (${berkasTurnitinDocs.length})` },
                ].map((opt) => (
                  <button key={opt.id} type="button" onClick={() => setJenisBerkasFilter(opt.id)} className={chipCls(jenisBerkasFilter === opt.id)}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {activeTab === "pendaftaran" ? (
        isRoleAdminTA ? (
          <div className="space-y-6">
            {jenisBerkasFilter !== "turnitin" && (
            <DokumenListTable
              title={`File Berkas Pendaftaran (${berkasPendaftaranDocs.length})`}
              subtitle="Daftar dokumen pendaftaran sidang mahasiswa. File PDF dapat langsung dilihat (Lihat); DOC/DOCX dan PDF dapat diunduh melalui server."
              documents={pagerPendaftaran.items}
              footer={<DocPager pager={pagerPendaftaran} />}
              emptyText={emptyFiltered}
              loading={loading}
              kind="pendaftaran"
              showStudent
              showSidangMeta
              showStatus
              onUpdateStatus={handleUpdateDokumenPendaftaranStatus}
              updatingStatusId={updatingStatusDokumenId}
              viewer={viewer}
              onDelete={handleDeletePendaftaran}
              deletingId={deletingId}
            />
            )}

            {jenisBerkasFilter !== "pendaftaran" && (
            <DokumenListTable
              title={`File Berkas Turnitin (${berkasTurnitinDocs.length})`}
              subtitle="Daftar dokumen pengecekan Turnitin / persyaratan mahasiswa. File PDF dapat langsung dilihat (Lihat); DOC/DOCX dan PDF dapat diunduh melalui server."
              documents={pagerTurnitin.items}
              footer={<DocPager pager={pagerTurnitin} />}
              emptyText={emptyFiltered}
              loading={loading}
              kind="pendaftaran"
              showStudent
              showSidangMeta
              showStatus
              onUpdateStatus={handleUpdateDokumenPendaftaranStatus}
              updatingStatusId={updatingStatusDokumenId}
              viewer={viewer}
              onDelete={handleDeletePendaftaran}
              deletingId={deletingId}
            />
            )}
          </div>
        ) : (
          <DokumenListTable
            title={`Dokumen Pendaftaran Sidang (${filteredPendaftaranDocs.length})`}
            subtitle="File PDF dapat langsung dilihat (Lihat); DOC/DOCX dan PDF dapat diunduh melalui server."
            documents={pagerDosen.items}
            footer={<DocPager pager={pagerDosen} />}
            emptyText={emptyFiltered}
            loading={loading}
            kind="pendaftaran"
            showStudent
            showSidangMeta
            showStatus
            viewer={viewer}
            deletingId={deletingId}
          />
        )
      ) : (
        <DokumenListTable
          title={`Dokumen Rekognisi Prestasi / Publikasi (${filteredRekognisiDocs.length})`}
          subtitle="File PDF dapat langsung dilihat (Lihat); DOC/DOCX dan PDF dapat diunduh melalui server."
          documents={pagerRekognisi.items}
          footer={<DocPager pager={pagerRekognisi} />}
          emptyText={emptyFiltered}
          loading={loading}
          kind="rekognisi"
          showStudent
          showSidangMeta={false}
          showStatus
          onUpdateStatus={isRoleAdminTA ? handleUpdateRekognisiStatus : undefined}
          updatingStatusId={updatingStatusRekognisiId}
          viewer={viewer}
          onDelete={isRoleAdminTA ? handleDeleteRekognisi : undefined}
          deletingId={deletingId}
        />
      )}

      <PdfPreviewModal previewState={viewer.previewState} onClose={viewer.closePreview} />
    </div>
  );
}

const INITIAL_NILAI_FILTERS = {
  jenisSidang: "Sempro",
  q: "",
  prodi: [],
  angkatan: [],
  status: [],
  statusBerkas: [],
  dosen: "",
  page: 1,
  per_page: 10,
};

export function AdminRekapNilaiView({ onNotify }) {
  const [filters, setFilters] = useState(INITIAL_NILAI_FILTERS);
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({
    current_page: 1,
    per_page: 10,
    total: 0,
    last_page: 1,
    facets: {
      prodis: [],
      angkatans: [],
      statuses: [],
      berkas_statuses: [],
      dosen: [],
    },
  });
  const [loading, setLoading] = useState(false);
  const [updatingNim, setUpdatingNim] = useState(null);

  const loadRekapNilai = useCallback(
    async (activeFilters) => {
      setLoading(true);
      try {
        const res = await authApi.getRekapNilaiList({
          jenis_sidang: activeFilters.jenisSidang,
          q: activeFilters.q.trim(),
          prodi: activeFilters.prodi.join(","),
          angkatan: activeFilters.angkatan.join(","),
          status: activeFilters.status.join(","),
          status_berkas: activeFilters.statusBerkas.join(","),
          dosen: activeFilters.dosen,
          page: activeFilters.page,
          per_page: activeFilters.per_page,
        });
        if (Array.isArray(res?.data)) setRows(res.data);
        if (res?.meta) setMeta(res.meta);
      } catch (err) {
        if (onNotify) onNotify(err?.message || "Gagal memuat rekap nilai mahasiswa.");
      } finally {
        setLoading(false);
      }
    },
    [onNotify]
  );

  useEffect(() => {
    const timer = setTimeout(
      () => {
        loadRekapNilai(filters);
      },
      filters.q ? 250 : 0
    );
    return () => clearTimeout(timer);
  }, [filters, loadRekapNilai]);

  const updateFilter = (patch) => {
    setFilters((prev) => ({
      ...prev,
      ...patch,
      page: patch.page !== undefined ? patch.page : 1,
    }));
  };

  const resetSlicers = () => {
    setFilters((prev) => ({
      ...INITIAL_NILAI_FILTERS,
      jenisSidang: prev.jenisSidang,
      per_page: prev.per_page,
    }));
  };

  const handleDecision = async (row, keputusan) => {
    if (!row?.nim || updatingNim) return;
    setUpdatingNim(row.nim);
    try {
      const res = await authApi.updateStatusSidang(row.nim, {
        jenis_sidang: filters.jenisSidang,
        keputusan,
      });
      await loadRekapNilai(filters);
      if (onNotify) {
        onNotify(res?.message || `Status sidang ${row.nama} berhasil diperbarui.`);
      }
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal memperbarui status sidang.");
    } finally {
      setUpdatingNim(null);
    }
  };

  const jenisSidang = filters.jenisSidang;
  // Sempro & Semhas: 3 dosen (1 pembimbing + 2 penguji); Sidang TA: 4 dosen
  const dosenHeaders =
    jenisSidang === "Sidang TA"
      ? ["Dosen 1", "Dosen 2", "Dosen 3", "Dosen 4"]
      : ["Dosen 1", "Dosen 2", "Dosen 3"];
  const totalCols = 3 + dosenHeaders.length;

  const statusFacets = meta?.facets?.statuses || [];
  const prodiFacets = meta?.facets?.prodis || [];
  const angkatanFacets = meta?.facets?.angkatans || [];
  const berkasFacets = meta?.facets?.berkas_statuses || [];
  const dosenFacets = meta?.facets?.dosen || [];

  const currentPage = meta?.current_page || 1;
  const lastPage = meta?.last_page || 1;
  const total = meta?.total ?? rows.length;
  const visiblePages = getVisiblePages(currentPage, lastPage);

  const hasActiveFilter =
    Boolean(filters.q) ||
    Boolean(filters.dosen) ||
    filters.prodi.length > 0 ||
    filters.angkatan.length > 0 ||
    filters.status.length > 0 ||
    filters.statusBerkas.length > 0;

  const pageBtn =
    "flex h-8 min-w-8 items-center justify-center rounded-lg border border-slate-200 px-2.5 text-xs font-semibold transition";

  const getStatusBadgeClass = (statusText) => {
    const val = String(statusText || "");
    if (val.startsWith("Lulus ")) {
      return "border-emerald-200 bg-emerald-100 text-emerald-800";
    }
    if (val.startsWith("Tidak Lulus ")) {
      return "border-rose-200 bg-rose-100 text-rose-800";
    }
    if (val.startsWith("Sedang Mengikuti ")) {
      return "border-sky-200 bg-sky-100 text-sky-800";
    }
    return "border-slate-200 bg-slate-100 text-slate-600";
  };

  const getStatusChipActiveClass = (statusText) => {
    const val = String(statusText || "");
    if (val.startsWith("Lulus ")) return "bg-emerald-600 text-white shadow-xs";
    if (val.startsWith("Tidak Lulus ")) return "bg-rose-600 text-white shadow-xs";
    if (val.startsWith("Sedang Mengikuti ")) return "brand-gradient text-white shadow-xs";
    return "bg-slate-800 text-white shadow-xs";
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Daftar Nilai & Kelulusan Sidang"
        subtitle="Pantau nilai tiap dosen penguji/pembimbing per tahap sidang, saring dengan slicer, dan tetapkan kelulusan ke Status_Sidang."
        right={
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-bold text-sky-800">
              Total: {total} Mahasiswa
            </span>
            <button
              type="button"
              onClick={() => loadRekapNilai(filters)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
            >
              <RefreshCw size={14} />
              <span>Segarkan</span>
            </button>
          </div>
        }
      />

      {/* Pilihan Tahap Sidang (Sempro / Sidang Akhir) */}
      <div className="inline-flex gap-1.5 rounded-xl bg-slate-200/60 p-1.5 shadow-inner">
        <button
          type="button"
          onClick={() =>
            updateFilter({ jenisSidang: "Sempro", status: [], page: 1 })
          }
          className={`rounded-lg px-5 py-2 text-xs font-semibold transition-colors ${
            jenisSidang === "Sempro"
              ? "brand-gradient text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Nilai Sempro
        </button>
        <button
          type="button"
          onClick={() =>
            updateFilter({ jenisSidang: "Semhas", status: [], page: 1 })
          }
          className={`rounded-lg px-5 py-2 text-xs font-semibold transition-colors ${
            jenisSidang === "Semhas"
              ? "brand-gradient text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Nilai Semhas
        </button>
        <button
          type="button"
          onClick={() =>
            updateFilter({ jenisSidang: "Sidang TA", status: [], page: 1 })
          }
          className={`rounded-lg px-5 py-2 text-xs font-semibold transition-colors ${
            jenisSidang === "Sidang TA"
              ? "brand-gradient text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Nilai Sidang Akhir
        </button>
      </div>

      {/* Panel Slicer Multi-Filter */}
      <section className="card-shadow space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-brand-600" />
            <h2 className="text-sm font-bold text-slate-900">Slicer Daftar Nilai Mahasiswa</h2>
            <span className="text-xs text-slate-400">
              (Klik satu atau beberapa chip untuk memfilter data)
            </span>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetSlicers}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100"
            >
              <RotateCcw size={13} />
              <span>Reset Slicer</span>
            </button>
          )}
        </div>

        {/* Baris 1: Pencarian Nama/NIM, Filter Dosen, dan Jumlah Baris */}
        <div className="grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Cari Mahasiswa (Nama / NIM)
            </label>
            <div className="relative">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={filters.q}
                onChange={(e) => updateFilter({ q: e.target.value, page: 1 })}
                placeholder="Cari nama atau NIM mahasiswa..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-8 text-xs text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-sky-500/10"
              />
              {filters.q && (
                <button
                  type="button"
                  onClick={() => updateFilter({ q: "", page: 1 })}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Dosen Pembimbing / Penguji
            </label>
            <select
              value={filters.dosen}
              onChange={(e) => updateFilter({ dosen: e.target.value, page: 1 })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-brand-500"
            >
              <option value="">Semua Dosen</option>
              {dosenFacets.map((d) => (
                <option key={d.nip} value={d.nip}>
                  {d.nama}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Baris per Halaman
            </label>
            <select
              value={filters.per_page}
              onChange={(e) =>
                updateFilter({ per_page: Number(e.target.value), page: 1 })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-brand-500"
            >
              <option value={10}>10 baris</option>
              <option value={25}>25 baris</option>
              <option value={50}>50 baris</option>
              <option value={100}>100 baris</option>
            </select>
          </div>
        </div>

        {/* Baris 2: Slicer Status Sidang */}
        <div>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Slicer Status Sidang
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => updateFilter({ status: [], page: 1 })}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                filters.status.length === 0
                  ? "bg-slate-900 text-white shadow-xs"
                  : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
              }`}
            >
              Semua Status
            </button>
            {statusFacets.map((opt) => {
              const active = filters.status.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    updateFilter({
                      status: toggleArrayValue(filters.status, opt.value),
                      page: 1,
                    })
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? getStatusChipActiveClass(opt.value)
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {opt.value} ({opt.count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Baris 3: Slicer Program Studi & Angkatan */}
        <div className="grid gap-4 border-t border-slate-100 pt-3 md:grid-cols-2">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Slicer Program Studi
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => updateFilter({ prodi: [], page: 1 })}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  filters.prodi.length === 0
                    ? "bg-slate-900 text-white shadow-xs"
                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                Semua
              </button>
              {prodiFacets.map((p) => {
                const active = filters.prodi.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() =>
                      updateFilter({
                        prodi: toggleArrayValue(filters.prodi, p),
                        page: 1,
                      })
                    }
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-brand-900 text-white shadow-xs"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Slicer Angkatan
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => updateFilter({ angkatan: [], page: 1 })}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  filters.angkatan.length === 0
                    ? "bg-slate-900 text-white shadow-xs"
                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                Semua
              </button>
              {angkatanFacets.map((tahun) => {
                const val = String(tahun);
                const active = filters.angkatan.includes(val);
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() =>
                      updateFilter({
                        angkatan: toggleArrayValue(filters.angkatan, val),
                        page: 1,
                      })
                    }
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? "brand-gradient text-white shadow-xs"
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {val}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <div className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-4">Nama</th>
                <th className="px-4 py-4">NIM</th>
                {dosenHeaders.map((label) => (
                  <th key={label} className="px-4 py-4">
                    {label}
                  </th>
                ))}
                <th className="px-6 py-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={totalCols} className="px-6 py-8 text-center text-slate-400">
                    Memuat daftar nilai mahasiswa dari SQL Server...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={totalCols} className="px-6 py-8 text-center text-slate-400">
                    Tidak ada data mahasiswa yang cocok dengan slicer aktif.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const isUpdating = updatingNim === row.nim;
                  const statusStr = String(row.status || "");
                  const isLulus = statusStr.startsWith("Lulus ");
                  const isTidakLulus = statusStr.startsWith("Tidak Lulus ");

                  return (
                    <tr key={`${row.nim}-${jenisSidang}`} className="transition-colors hover:bg-slate-50/60">
                      <td className="px-6 py-4">
                        <span className="block font-bold text-slate-900">{row.nama}</span>
                        {(row.prodi || row.tahun_masuk) && (
                          <span className="mt-0.5 block text-[11px] text-slate-400">
                            {row.prodi || "-"} · {row.tahun_masuk || "-"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 font-mono font-medium text-slate-600 whitespace-nowrap">
                        {row.nim}
                      </td>
                      {dosenHeaders.map((_, slotIdx) => {
                        const slot = row.dosen_slots?.[slotIdx];
                        return (
                          <td key={slotIdx} className="px-4 py-4 align-top">
                            {slot?.nama_dosen ? (
                              <div className="space-y-1">
                                <p
                                  className="max-w-[165px] truncate font-semibold text-slate-800"
                                  title={`${slot.nama_dosen} (${slot.peran || "Penilai"})`}
                                >
                                  {slot.nama_dosen}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                      slot.nilai !== null && slot.nilai !== undefined
                                        ? "border border-sky-200 bg-sky-50 text-sky-800"
                                        : "border border-slate-200 bg-slate-50 text-slate-500"
                                    }`}
                                  >
                                    {slot.nilai !== null && slot.nilai !== undefined
                                      ? Number(slot.nilai).toFixed(2)
                                      : "Belum dinilai"}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="px-6 py-4 text-center whitespace-nowrap">
                        <div className="flex flex-col items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-full border px-3 py-0.5 text-[11px] font-semibold ${getStatusBadgeClass(
                              statusStr
                            )}`}
                          >
                            {statusStr}
                          </span>
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleDecision(row, "lulus")}
                              title={
                                jenisSidang === "Sempro"
                                  ? "Tetapkan Lulus Sidang Sempro"
                                  : jenisSidang === "Semhas"
                                  ? "Tetapkan Lulus Semhas"
                                  : "Tetapkan Lulus Sidang Akhir"
                              }
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                                isLulus
                                  ? "bg-emerald-600 text-white shadow-xs"
                                  : "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white"
                              }`}
                            >
                              <Check size={12} />
                              <span>{isUpdating ? "..." : "Lulus"}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleDecision(row, "tidak_lulus")}
                              title={
                                jenisSidang === "Sempro"
                                  ? "Tetapkan Tidak Lulus Sidang Sempro"
                                  : jenisSidang === "Semhas"
                                  ? "Tetapkan Tidak Lulus Semhas"
                                  : "Tetapkan Tidak Lulus Sidang Akhir"
                              }
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                                isTidakLulus
                                  ? "bg-rose-600 text-white shadow-xs"
                                  : "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white"
                              }`}
                            >
                              <X size={12} />
                              <span>{isUpdating ? "..." : "Tidak Lulus"}</span>
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4">
          <span className="text-xs text-slate-500">
            Menampilkan {rows.length} dari {total} mahasiswa · Halaman {currentPage} dari {lastPage}
          </span>
          <nav aria-label="Halaman Daftar Nilai" className="flex gap-1.5">
            <button
              type="button"
              className={`${pageBtn} text-slate-400 disabled:opacity-40`}
              disabled={currentPage <= 1}
              onClick={() => updateFilter({ page: currentPage - 1 })}
              aria-label="Sebelumnya"
            >
              <ChevronLeft size={15} />
            </button>
            {visiblePages.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => updateFilter({ page: n })}
                className={`${pageBtn} ${
                  n === currentPage
                    ? "border-brand-500 brand-gradient text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              className={`${pageBtn} text-slate-400 disabled:opacity-40`}
              disabled={currentPage >= lastPage}
              onClick={() => updateFilter({ page: currentPage + 1 })}
              aria-label="Berikutnya"
            >
              <ChevronRight size={15} />
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
}
