import { Calendar, Check, ChevronLeft, ChevronRight, Filter, Plus, RotateCcw, Search, X } from "lucide-react";

const JADWAL_LABEL = {
  jadwal_sempro: "Seminar Proposal",
  jadwal_semhas: "Seminar Hasil",
  jadwal_sidang_akhir: "Sidang Akhir TA",
};

const JADWAL_ROWS = [
  {
    tanggal: "2026-11-20",
    nim: "M0521088",
    penguji: "Dr. Budi Santoso, M.Kom. (Ketua); Bambang Widoyono, M.T.",
    jamMulai: "09:00 WIB",
    jamSelesai: "10:30 WIB",
    ruangan: "Ruang Sidang 1",
  },
  {
    tanggal: "2026-11-21",
    nim: "L0225036",
    penguji: "Dr. Siti Aminah, M.T.; Dr. Budi Santoso, M.Kom.",
    jamMulai: "13:00 WIB",
    jamSelesai: "14:30 WIB",
    ruangan: "Ruang Sidang 2",
  },
];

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

export function AdminJadwalView({ activeMenu }) {
  const title = JADWAL_LABEL[activeMenu] || "Seminar Proposal";
  return (
    <div className="space-y-6">
      <SectionHeader
        title={`Jadwal ${title}`}
        subtitle="Daftar jadwal pelaksanaan seminar dan sidang tugas akhir mahasiswa."
        right={
          <span className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-4 py-1.5 text-xs font-semibold text-sky-800">
            <Calendar size={14} />
            <span>Data Terhubung ke SQL Server</span>
          </span>
        }
      />

      <div className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-4">Tanggal</th>
                <th className="px-4 py-4">NIM</th>
                <th className="px-4 py-4">Penguji</th>
                <th className="px-4 py-4">Jam Mulai</th>
                <th className="px-4 py-4">Jam Selesai</th>
                <th className="px-6 py-4">Ruangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {JADWAL_ROWS.map((row) => (
                <tr key={`${row.tanggal}-${row.nim}`} className="transition-colors hover:bg-slate-50/60">
                  <td className="px-6 py-4 font-semibold text-slate-900">{row.tanggal}</td>
                  <td className="px-4 py-4 font-mono font-medium">{row.nim}</td>
                  <td className="px-4 py-4">{row.penguji}</td>
                  <td className="px-4 py-4">{row.jamMulai}</td>
                  <td className="px-4 py-4">{row.jamSelesai}</td>
                  <td className="px-6 py-4">
                    <span className="inline-block rounded-md bg-sky-100 px-2.5 py-1 font-semibold text-sky-800">
                      {row.ruangan}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminDosenView({ dosenList, onOpenAddModal }) {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Dosen Pembimbing"
        subtitle="Daftar dosen pembimbing beserta bidang kepakaran dan jumlah mahasiswa bimbingan."
        right={
          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0ea5e9] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-600"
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
                dosenList.map((d, idx) => (
                  <tr key={d.nip || idx} className="transition-colors hover:bg-slate-50/60">
                    <td className="px-6 py-4 font-bold text-slate-900">{d.nama}</td>
                    <td className="px-4 py-4 font-mono">{d.nip}</td>
                    <td className="px-4 py-4">{d.kepakaran || "-"}</td>
                    <td className="px-6 py-4 text-center">
                      <span className="inline-block rounded-full bg-sky-50 px-3 py-1 font-bold text-sky-800 border border-sky-200">
                        {d.jumlah_bimbingan_aktif ?? d.jumlah_bimbingan ?? 0} Mahasiswa
                      </span>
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

export function AdminNilaiView({ nilaiList, onUpdateNilai, onSaveNilai }) {
  const fields = [
    { key: "sempro", label: "Nilai Sempro" },
    { key: "semhas", label: "Nilai Semhas" },
    { key: "sidang_akhir", label: "Nilai Sidang Akhir" },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Input Nilai Tugas Akhir"
        subtitle="Kelola dan perbarui nilai Sempro, Semhas, serta Sidang Akhir mahasiswa."
      />

      <div className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-4">Nama Mahasiswa</th>
                {fields.map((f) => (
                  <th key={f.key} className="px-4 py-4 text-center">
                    {f.label}
                  </th>
                ))}
                <th className="px-6 py-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {nilaiList.map((item, index) => (
                <tr key={item.nim} className="transition-colors hover:bg-slate-50/60">
                  <td className="px-6 py-4">
                    <span className="block font-bold text-slate-900">{item.nama}</span>
                    <span className="font-mono text-[11px] text-slate-500">{item.nim}</span>
                  </td>
                  {fields.map((f) => (
                    <td key={f.key} className="px-4 py-4 text-center">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        placeholder="0-100"
                        value={item[f.key]}
                        onChange={(e) => onUpdateNilai(index, f.key, e.target.value)}
                        className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-center text-xs font-semibold outline-none focus:border-[#0ea5e9]"
                      />
                    </td>
                  ))}
                  <td className="px-6 py-4 text-center">
                    <button
                      type="button"
                      onClick={() => onSaveNilai(item.nim)}
                      className="rounded-lg bg-[#0ea5e9] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sky-600"
                    >
                      Submit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
            <Filter size={16} className="text-[#0ea5e9]" />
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
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-8 text-xs text-slate-900 outline-none focus:border-[#0ea5e9] focus:ring-4 focus:ring-sky-500/10"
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#0ea5e9]"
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
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-[#0ea5e9]"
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
                className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#0ea5e9]"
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
                : "bg-[#0ea5e9] text-white shadow-xs";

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
                      ? "bg-[#1e3a8a] text-white shadow-xs"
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
                    ? "border-[#0ea5e9] bg-[#0ea5e9] text-white shadow-xs"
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

export function DosenJadwalView({ onOpenReschedule }) {
  return (
    <div className="space-y-6">
      <SectionHeader
        title="Jadwal Ujian & Sidang"
        subtitle="Daftar jadwal seminar dan sidang tugas akhir di mana Anda bertugas sebagai penguji atau pembimbing."
      />

      <div className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-4">Tanggal</th>
                <th className="px-4 py-4">NIM</th>
                <th className="px-4 py-4">Penguji</th>
                <th className="px-4 py-4">Jam Mulai</th>
                <th className="px-4 py-4">Jam Selesai</th>
                <th className="px-4 py-4">Ruangan</th>
                <th className="px-6 py-4 text-center">Aksi Reschedule</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              <tr className="transition-colors hover:bg-slate-50/60">
                <td className="px-6 py-4 font-semibold text-slate-900">2026-11-20</td>
                <td className="px-4 py-4 font-mono font-medium">M0521088</td>
                <td className="px-4 py-4">Dr. Budi Santoso, M.Kom.; Bambang Widoyono, M.T.</td>
                <td className="px-4 py-4">09:00 WIB</td>
                <td className="px-4 py-4">10:30 WIB</td>
                <td className="px-4 py-4">
                  <span className="inline-block rounded-md bg-sky-100 px-2.5 py-1 font-semibold text-sky-800">
                    Ruang Sidang 1
                  </span>
                </td>
                <td className="px-6 py-4 text-center">
                  <button
                    type="button"
                    onClick={onOpenReschedule}
                    className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-amber-600"
                  >
                    Reschedule
                  </button>
                </td>
              </tr>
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
                        className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-amber-600"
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
