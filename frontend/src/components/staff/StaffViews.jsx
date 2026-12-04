import { useCallback, useEffect, useState } from "react";
import { Calendar, Check, ChevronLeft, ChevronRight, Filter, Plus, RefreshCw, RotateCcw, Search, Sparkles, X } from "lucide-react";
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
}) {
  const title = JADWAL_LABEL[activeMenu] || "Seminar Proposal";
  const jenisFilter = JADWAL_JENIS_FILTER[activeMenu] || "Sempro";
  const rows = jadwalList.filter((r) => r.jenis_sidang === jenisFilter);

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
            {onOpenGenerateModal && (
              <button
                type="button"
                onClick={onOpenGenerateModal}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0ea5e9] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-600"
              >
                <Sparkles size={14} />
                <span>Generate Jadwal Otomatis</span>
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
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {jadwalLoading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                    Memuat jadwal dari database...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400">
                    {activeMenu === "jadwal_semhas"
                      ? "Database Penjadwalan Tugas Akhir hanya memakai jenis sidang Sempro dan Sidang TA."
                      : `Belum ada jadwal ${title} di database.`}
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
                              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-sky-200 bg-sky-50 text-sky-600 transition-colors hover:border-[#0ea5e9] hover:bg-[#0ea5e9] hover:text-white"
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

export function DosenJadwalView({ jadwalList = [], jadwalLoading = false, onRefreshJadwal, onOpenReschedule }) {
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
                <th className="px-6 py-4 text-center">Aksi Reschedule</th>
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
                      <button
                        type="button"
                        onClick={() => onOpenReschedule && onOpenReschedule(row)}
                        className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-amber-600"
                      >
                        Reschedule
                      </button>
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

export function StaffDokumenView({ isRoleAdminTA = false, onNotify }) {
  const [activeTab, setActiveTab] = useState("pendaftaran");
  const [sidangFilter, setSidangFilter] = useState("all");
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

  const handleDeletePendaftaran = async (doc) => {
    setDeletingId(doc.id_dokumen);
    try {
      const res = await authApi.deleteDokumenPendaftaran(doc.id_dokumen);
      await loadAllDocuments();
      if (onNotify) onNotify(res?.message || "Dokumen pendaftaran berhasil dihapus.");
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal menghapus dokumen pendaftaran.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteRekognisi = async (doc) => {
    setDeletingId(doc.id_rekognisi);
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
    if (!doc?.id_dokumen || updatingStatusDokumenId) return;
    await runStatusUpdate({
      setUpdating: setUpdatingStatusDokumenId,
      id: doc.id_dokumen,
      apiCall: () => authApi.updateDokumenPendaftaranStatus(doc.id_dokumen, nextStatus),
      fallbackMsg: `Status dokumen ${doc.nim} diperbarui menjadi "${nextStatus}".`,
    });
  };

  const handleUpdateRekognisiStatus = async (doc, nextStatus) => {
    if (!doc?.id_rekognisi || updatingStatusRekognisiId) return;
    await runStatusUpdate({
      setUpdating: setUpdatingStatusRekognisiId,
      id: doc.id_rekognisi,
      apiCall: () => authApi.updateRekognisiStatus(doc.id_rekognisi, nextStatus),
      fallbackMsg: `Status rekognisi ${doc.nim} diperbarui menjadi "${nextStatus}".`,
    });
  };

  const isTurnitinDoc = (doc) =>
    String(doc?.jenis_dokumen || "").toLowerCase().includes("turnitin");
  const isSemhasDoc = (doc) =>
    String(doc?.jenis_dokumen || "").toLowerCase().includes("semhas");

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

  const filteredPendaftaranDocs = pendaftaranDocs.filter((doc) =>
    matchesSidangFilter(doc, sidangFilter)
  );
  const berkasPendaftaranDocs = filteredPendaftaranDocs.filter((doc) => !isTurnitinDoc(doc));
  const berkasTurnitinDocs = filteredPendaftaranDocs.filter(isTurnitinDoc);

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
                ? "bg-[#1fc2f2] text-slate-900 shadow-xs"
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
                ? "bg-[#1fc2f2] text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Dokumen Rekognisi ({rekognisiDocs.length})
          </button>
        </div>

        {activeTab === "pendaftaran" && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 shadow-xs">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <Filter size={13} className="text-[#0ea5e9]" />
              <span>Filter:</span>
            </span>
            {filterOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSidangFilter(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  sidangFilter === opt.id
                    ? "bg-[#0ea5e9] text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {opt.label} ({opt.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {activeTab === "pendaftaran" ? (
        isRoleAdminTA ? (
          <div className="space-y-6">
            <DokumenListTable
              title={`File Berkas Pendaftaran (${berkasPendaftaranDocs.length})`}
              subtitle="Daftar dokumen pendaftaran sidang mahasiswa. File PDF dapat langsung dilihat (Lihat); DOC/DOCX dan PDF dapat diunduh melalui server."
              documents={berkasPendaftaranDocs}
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

            <DokumenListTable
              title={`File Berkas Turnitin (${berkasTurnitinDocs.length})`}
              subtitle="Daftar dokumen pengecekan Turnitin / persyaratan mahasiswa. File PDF dapat langsung dilihat (Lihat); DOC/DOCX dan PDF dapat diunduh melalui server."
              documents={berkasTurnitinDocs}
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
          </div>
        ) : (
          <DokumenListTable
            title={`Dokumen Pendaftaran Sidang (${filteredPendaftaranDocs.length})`}
            subtitle="File PDF dapat langsung dilihat (Lihat); DOC/DOCX dan PDF dapat diunduh melalui server."
            documents={filteredPendaftaranDocs}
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
          title="Dokumen Rekognisi Prestasi / Publikasi"
          subtitle="File PDF dapat langsung dilihat (Lihat); DOC/DOCX dan PDF dapat diunduh melalui server."
          documents={rekognisiDocs}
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
  const dosenHeaders =
    jenisSidang === "Sempro"
      ? ["Dosen 1", "Dosen 2", "Dosen 3"]
      : ["Dosen 1", "Dosen 2", "Dosen 3", "Dosen 4"];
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
    if (val.startsWith("Sedang Mengikuti ")) return "bg-[#0ea5e9] text-white shadow-xs";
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
              ? "bg-[#1fc2f2] text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Nilai Sempro
        </button>
        <button
          type="button"
          onClick={() =>
            updateFilter({ jenisSidang: "Sidang TA", status: [], page: 1 })
          }
          className={`rounded-lg px-5 py-2 text-xs font-semibold transition-colors ${
            jenisSidang === "Sidang TA"
              ? "bg-[#1fc2f2] text-slate-900 shadow-xs"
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
            <Filter size={16} className="text-[#0ea5e9]" />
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
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-8 text-xs text-slate-900 outline-none focus:border-[#0ea5e9] focus:ring-4 focus:ring-sky-500/10"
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#0ea5e9]"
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
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#0ea5e9]"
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

        {/* Baris 3: Slicer Status Berkas, Program Studi, & Angkatan */}
        <div className="grid gap-4 border-t border-slate-100 pt-3 md:grid-cols-3">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Slicer Berkas Pendaftaran
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => updateFilter({ statusBerkas: [], page: 1 })}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  filters.statusBerkas.length === 0
                    ? "bg-slate-900 text-white shadow-xs"
                    : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                Semua
              </button>
              {berkasFacets.map((b) => {
                const active = filters.statusBerkas.includes(b.value);
                const activeCls =
                  b.value === "approve"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : b.value === "reject"
                    ? "bg-rose-600 text-white shadow-xs"
                    : "bg-slate-700 text-white shadow-xs";
                return (
                  <button
                    key={b.value}
                    type="button"
                    onClick={() =>
                      updateFilter({
                        statusBerkas: toggleArrayValue(filters.statusBerkas, b.value),
                        page: 1,
                      })
                    }
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? activeCls
                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {b.label} ({b.count})
                  </button>
                );
              })}
            </div>
          </div>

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
                        ? "bg-[#1e3a8a] text-white shadow-xs"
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
                        ? "bg-[#0ea5e9] text-white shadow-xs"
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
