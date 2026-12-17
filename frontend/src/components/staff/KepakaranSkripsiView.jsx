import { useState, useEffect } from "react";
import { RefreshCw, Search, BookOpen, X, Check } from "lucide-react";
import * as topikSkripsiApi from "../../api/topikSkripsi";
import { KEPAKARAN_OPTIONS } from "../../data/kepakaran.js";

/**
 * Modal pemilihan kepakaran (single choice) sesuai gambar
 */
function KepakaranModal({ isOpen, onClose, mahasiswa, onSave }) {
  const [selectedKepakaran, setSelectedKepakaran] = useState(null);
  const [availableKepakaran, setAvailableKepakaran] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadAvailableKepakaran();
      // Topik lama di luar 5 kepakaran (mis. "Machine Learning") harus dipilih ulang
      setSelectedKepakaran(KEPAKARAN_OPTIONS.includes(mahasiswa?.kepakaran) ? mahasiswa.kepakaran : null);
    }
  }, [isOpen, mahasiswa]);

  const loadAvailableKepakaran = async () => {
    try {
      setLoading(true);
      const response = await topikSkripsiApi.getAvailableKepakaran();
      setAvailableKepakaran(response.data || []);
    } catch (error) {
      console.error("Error loading kepakaran:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!selectedKepakaran) {
      alert("Pilih salah satu kepakaran");
      return;
    }

    try {
      setSaving(true);
      await topikSkripsiApi.updateTopikSkripsi(mahasiswa.nim, selectedKepakaran);
      onSave(mahasiswa.nim, selectedKepakaran);
      onClose();
    } catch (error) {
      console.error("Error saving kepakaran:", error);
      alert(error?.message || "Gagal menyimpan kepakaran");
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        {/* Header */}
        <div className="mb-5 border-b border-slate-200 pb-4">
          <h3 className="text-lg font-bold text-slate-800">Tambah Bidang Kepakaran</h3>
          <p className="mt-1 text-sm text-slate-500">
            NIM: <span className="font-semibold">{mahasiswa?.nim}</span> - {mahasiswa?.nama}
          </p>
          <p className="text-xs text-slate-400 italic mt-1">Pilih 1 kepakaran untuk mahasiswa ini</p>
        </div>

        {/* Loading */}
        {loading && (
          <div className="text-center py-8">
            <RefreshCw size={20} className="animate-spin text-sky-500 mx-auto mb-2" />
            <p className="text-sm text-slate-500">Memuat kepakaran...</p>
          </div>
        )}

        {/* Kepakaran List - Single Choice */}
        {!loading && (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {mahasiswa?.kepakaran && !KEPAKARAN_OPTIONS.includes(mahasiswa.kepakaran) && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                Topik lama <b>{mahasiswa.kepakaran}</b> tidak dikenali saat Generate Jadwal. Pilih salah satu kepakaran di bawah.
              </p>
            )}
            {availableKepakaran.map(({ kepakaran, jumlah_dosen: relatedCount }) => {
              const isSelected = selectedKepakaran === kepakaran;

              return (
                <label
                  key={kepakaran}
                  className={`flex items-center justify-between gap-3 rounded-lg border p-3 cursor-pointer transition-all ${
                    isSelected
                      ? "border-emerald-500 bg-emerald-50"
                      : "border-slate-200 hover:border-sky-300 hover:bg-sky-50/50"
                  }`}
                >
                  <div className="flex items-center gap-3 flex-1">
                    <input
                      type="radio"
                      name="kepakaran"
                      checked={isSelected}
                      onChange={() => setSelectedKepakaran(kepakaran)}
                      className="h-4 w-4 cursor-pointer text-emerald-600 focus:ring-emerald-500"
                    />
                    <div className="flex-1">
                      <span className={`text-sm font-semibold ${isSelected ? "text-emerald-800" : "text-slate-700"}`}>
                        {kepakaran}
                      </span>
                      <span className={`ml-2 text-xs ${relatedCount > 0 ? "text-slate-500" : "text-red-600"}`}>
                        ({relatedCount > 0 ? `${relatedCount} dosen` : "belum ada dosen"})
                      </span>
                    </div>
                  </div>
                  {isSelected && (
                    <Check size={18} className="text-emerald-600 shrink-0" />
                  )}
                </label>
              );
            })}
          </div>
        )}

        {/* Actions */}
        <div className="mt-6 flex gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !selectedKepakaran}
            className="flex-1 rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? "Menyimpan..." : "OK"}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * View Kepakaran Skripsi untuk Dosen
 * Menampilkan tabel mahasiswa dengan kolom: NIM, Nama, Judul Skripsi, Kepakaran
 */
export default function KepakaranSkripsiView() {
  const [mahasiswaList, setMahasiswaList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedMahasiswa, setSelectedMahasiswa] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const perPage = 15;

  useEffect(() => {
    loadMahasiswa();
  }, [currentPage, searchQuery]);

  const loadMahasiswa = async () => {
    try {
      setLoading(true);
      const response = await topikSkripsiApi.getMahasiswaWithTopik({
        page: currentPage,
        per_page: perPage,
        search: searchQuery,
      });

      setMahasiswaList(response.data || []);
      setTotalPages(response.pagination?.total_pages || 1);
    } catch (error) {
      console.error("Error loading mahasiswa:", error);
      alert("Gagal memuat daftar mahasiswa");
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1); // Reset to page 1 on search
  };

  const handleOpenModal = (mahasiswa) => {
    setSelectedMahasiswa(mahasiswa);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setSelectedMahasiswa(null);
  };

  const handleSaveKepakaran = (nim, kepakaran) => {
    // Update local state
    setMahasiswaList((prev) =>
      prev.map((m) => (m.nim === nim ? { ...m, kepakaran } : m))
    );
  };

  return (
    <div className="rounded-[32px] bg-white p-6 shadow-sm sm:p-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Kepakaran Skripsi</h2>
          <p className="mt-1 text-sm text-slate-500">
            Kelola kepakaran/topik skripsi mahasiswa untuk penjadwalan
          </p>
        </div>

        <button
          type="button"
          onClick={loadMahasiswa}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Search Bar */}
      <div className="mb-5">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari berdasarkan NIM atau nama mahasiswa..."
            value={searchQuery}
            onChange={handleSearch}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-700 placeholder-slate-400 transition-colors focus:border-sky-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-100"
          />
        </div>
      </div>

      {/* Alert Info */}
      <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-4">
        <p className="text-sm text-amber-800">
          <span className="font-semibold">📌 Penting:</span> Mahasiswa yang{" "}
          <span className="font-semibold">belum memiliki kepakaran</span>, atau kepakarannya berlabel
          <span className="font-semibold"> pilih ulang</span>, akan gagal saat Generate Jadwal. Kepakaran topik harus salah satu
          dari: {KEPAKARAN_OPTIONS.join(", ")}.
        </p>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="border-b-2 border-slate-200 bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-600">
                NIM
              </th>
              <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-600">
                Nama Mahasiswa
              </th>
              <th className="px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-600">
                Judul Skripsi
              </th>
              <th className="px-4 py-3 text-center text-xs font-bold uppercase tracking-wide text-slate-600">
                Kepakaran
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan="4" className="px-4 py-8 text-center text-sm text-slate-500">
                  <RefreshCw size={20} className="mx-auto mb-2 animate-spin text-sky-500" />
                  Memuat data...
                </td>
              </tr>
            ) : mahasiswaList.length === 0 ? (
              <tr>
                <td colSpan="4" className="px-4 py-8 text-center text-sm text-slate-500">
                  Tidak ada data mahasiswa
                </td>
              </tr>
            ) : (
              mahasiswaList.map((mahasiswa) => (
                <tr key={mahasiswa.nim} className="transition-colors hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm font-semibold text-slate-700">
                    {mahasiswa.nim}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-700">
                    {mahasiswa.nama}
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-600">
                    <div className="max-w-md line-clamp-2">
                      {mahasiswa.judul || <span className="italic text-slate-400">Belum ada judul</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleOpenModal(mahasiswa)}
                      className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                        !mahasiswa.kepakaran
                          ? "border border-slate-300 bg-white text-slate-600 hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700"
                          : KEPAKARAN_OPTIONS.includes(mahasiswa.kepakaran)
                            ? "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                      }`}
                      title={mahasiswa.kepakaran && !KEPAKARAN_OPTIONS.includes(mahasiswa.kepakaran)
                        ? "Kepakaran ini tidak dikenali saat Generate Jadwal. Klik untuk memilih ulang." : undefined}
                    >
                      <BookOpen size={14} />
                      <span>
                        {!mahasiswa.kepakaran
                          ? "Tambah Kepakaran"
                          : KEPAKARAN_OPTIONS.includes(mahasiswa.kepakaran)
                            ? mahasiswa.kepakaran
                            : `${mahasiswa.kepakaran} — pilih ulang`}
                      </span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Prev
          </button>

          <span className="text-sm text-slate-600">
            Halaman {currentPage} dari {totalPages}
          </span>

          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      )}

      {/* Modal */}
      <KepakaranModal
        isOpen={modalOpen}
        onClose={handleCloseModal}
        mahasiswa={selectedMahasiswa}
        onSave={handleSaveKepakaran}
      />
    </div>
  );
}
