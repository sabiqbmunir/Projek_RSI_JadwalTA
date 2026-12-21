import { useCallback, useEffect, useRef, useState } from "react";
import { Award, FolderOpen, FileText, X, AlertCircle, RefreshCw } from "lucide-react";
import { authApi } from "../../api/auth.js";
import {
  DokumenListTable,
  PdfPreviewModal,
  formatDocSize,
  useDocumentViewer,
  validateClientDocumentFile,
} from "../DokumenShared.jsx";

export default function MahasiswaRekognisi({ onNotify }) {
  const inputRef = useRef(null);
  const reuploadInputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState("idle");
  const [documents, setDocuments] = useState([]);
  const [conflictRegulerDocs, setConflictRegulerDocs] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [reuploadModalOpen, setReuploadModalOpen] = useState(false);
  const [reuploadTarget, setReuploadTarget] = useState(null);
  const [reuploadFile, setReuploadFile] = useState(null);
  const [reuploadError, setReuploadError] = useState("");
  const [reuploadStatus, setReuploadStatus] = useState("idle");
  const viewer = useDocumentViewer(onNotify);

  const loadRekognisi = useCallback(async () => {
    setLoadingDocs(true);
    try {
      const [rekRes, regRes] = await Promise.all([
        authApi.getDokumenPendaftaranList({ jenis_sidang: "SidangTA_Rekognisi" }),
        authApi.getDokumenPendaftaranList({ jenis_sidang: "Sidang TA" }),
      ]);
      if (Array.isArray(rekRes?.data)) setDocuments(rekRes.data);
      setConflictRegulerDocs(Array.isArray(regRes?.data) ? regRes.data : []);
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal memuat daftar dokumen rekognisi.");
    } finally {
      setLoadingDocs(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadRekognisi();
  }, [loadRekognisi]);

  const pickFile = (f) => {
    if (!f) return;
    const validationErr = validateClientDocumentFile(f);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setError("");
    setStatus("idle");
    setFile(f);
  };

  const clearFile = () => {
    setFile(null);
    setStatus("idle");
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleUpload = async () => {
    if (!file) {
      setError("Pilih file bukti rekognisi terlebih dahulu.");
      return;
    }
    const validationErr = validateClientDocumentFile(file);
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setError("");
    setStatus("uploading");
    try {
      const res = await authApi.uploadDokumenPendaftaran({
        file,
        jenis_sidang: "SidangTA_Rekognisi",
        jenis_dokumen: "Bukti Rekognisi",
      });
      setStatus("done");
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      await loadRekognisi();
      if (onNotify) {
        onNotify(res?.message || "Bukti rekognisi berhasil diunggah ke server!");
      }
    } catch (err) {
      setStatus("idle");
      const msg = err?.message || "Gagal mengunggah dokumen rekognisi.";
      setError(msg);
      if (onNotify) onNotify(msg);
    }
  };

  const handleDelete = async (doc) => {
    const targetJenisSidang = doc.jenis_sidang || "SidangTA_Rekognisi";
    setDeletingId(`pendaftaran-${targetJenisSidang}-${doc.id_dokumen}`);
    try {
      const res = await authApi.deleteDokumenPendaftaran(doc.id_dokumen, targetJenisSidang);
      await loadRekognisi();
      if (onNotify) onNotify(res?.message || `Dokumen "${doc.nama_file}" berhasil dihapus.`);
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal menghapus dokumen rekognisi.");
    } finally {
      setDeletingId(null);
    }
  };

  const openReuploadModal = (doc) => {
    setReuploadTarget(doc);
    setReuploadFile(null);
    setReuploadError("");
    setReuploadStatus("idle");
    setReuploadModalOpen(true);
  };

  const closeReuploadModal = () => {
    setReuploadModalOpen(false);
    setReuploadTarget(null);
    setReuploadFile(null);
    setReuploadError("");
    setReuploadStatus("idle");
    if (reuploadInputRef.current) reuploadInputRef.current.value = "";
  };

  const pickReuploadFile = (f) => {
    if (!f) return;
    const validationErr = validateClientDocumentFile(f);
    if (validationErr) {
      setReuploadError(validationErr);
      return;
    }
    setReuploadError("");
    setReuploadStatus("idle");
    setReuploadFile(f);
  };

  const handleReuploadSubmit = async () => {
    if (!reuploadFile || !reuploadTarget) {
      setReuploadError("Pilih file terlebih dahulu.");
      return;
    }
    const validationErr = validateClientDocumentFile(reuploadFile);
    if (validationErr) {
      setReuploadError(validationErr);
      return;
    }

    setReuploadError("");
    setReuploadStatus("uploading");
    try {
      const res = await authApi.uploadDokumenPendaftaran({
        file: reuploadFile,
        jenis_sidang: reuploadTarget.jenis_sidang || "SidangTA_Rekognisi",
        jenis_dokumen: reuploadTarget.jenis_dokumen || "Bukti Rekognisi",
      });
      setReuploadStatus("done");
      closeReuploadModal();
      await loadRekognisi();
      if (onNotify) {
        onNotify(res?.message || "Bukti rekognisi berhasil diupload ulang! Dokumen lama telah dihapus.");
      }
    } catch (err) {
      setReuploadStatus("idle");
      const msg = err?.message || "Gagal mengupload ulang dokumen rekognisi.";
      setReuploadError(msg);
      if (onNotify) onNotify(msg);
    }
  };

  return (
    <div className="space-y-6">
      {/* Title Card */}
      <div className="card-shadow flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-8 py-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Pendaftaran Sidang TA Rekognisi
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Unggah bukti pengakuan prestasi atau publikasi ilmiah (PDF, DOC, atau DOCX) tanpa Turnitin. Mahasiswa hanya boleh memilih satu jalur sidang akhir (Reguler atau Rekognisi).
          </p>
        </div>
        <button
          type="button"
          onClick={loadRekognisi}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
        >
          <RefreshCw size={14} />
          <span>Segarkan</span>
        </button>
      </div>

      {conflictRegulerDocs.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-xs font-medium text-amber-900"
        >
          <AlertCircle size={16} className="mt-0.5 shrink-0 text-amber-600" />
          <span>
            Anda sudah mengunggah berkas jalur <strong>Sidang TA Reguler</strong>. Mahasiswa hanya dapat memilih{" "}
            <strong>satu jalur sidang akhir</strong> (Reguler atau Rekognisi). Hapus berkas di menu{" "}
            <em>Upload Berkas &rarr; Sidang</em> terlebih dahulu bila ingin beralih ke jalur Sidang TA Rekognisi.
          </span>
        </div>
      )}

      {/* Grid Content */}
      <div className="grid items-start gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
        {/* Upload Card */}
        <section className="card-shadow flex flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-100 text-amber-600">
              <Award size={22} />
            </div>
            <div>
              <h2 className="text-[18px] font-bold text-slate-900">
                Upload Bukti Rekognisi (Sidang TA)
              </h2>
              <span className="text-xs text-slate-500">Sertifikat Juara / Surat Penerimaan Paper (Tanpa Turnitin)</span>
            </div>
          </div>

          {/* Dropzone */}
          <div
            className="dropzone mt-4 flex flex-col items-center px-6 py-8 text-center"
            data-dragging={dragging}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pickFile(e.dataTransfer.files?.[0]);
            }}
          >
            <p className="text-[15px] font-semibold text-slate-800">Pilih berkas dari perangkat Anda</p>
            <p className="mt-1 text-xs text-slate-500">Format: PDF / DOC / DOCX (Maks 20MB)</p>

            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.doc,.docx"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-lg brand-gradient px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-600 active:scale-[.98]"
            >
              <FolderOpen size={16} />
              <span>Pilih File</span>
            </button>
          </div>

          {/* File Info */}
          <div className="flex min-h-[82px] items-center py-3" aria-live="polite">
            {error ? (
              <div className="flex w-full items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-600">
                <AlertCircle size={15} className="shrink-0" />
                <span>{error}</span>
              </div>
            ) : file ? (
              <div className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <FileText size={22} className="shrink-0 text-sky-600" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-800">{file.name}</p>
                  <p className="text-xs text-slate-500">{formatDocSize(file.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={clearFile}
                  aria-label="Hapus file"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                >
                  <X size={16} />
                </button>
              </div>
            ) : status === "done" ? (
              <p className="text-xs font-medium text-emerald-600">
                Bukti rekognisi berhasil diunggah ke server. Silakan cek daftar di bawah.
              </p>
            ) : (
              <p className="text-xs text-slate-400 italic">Belum ada file bukti dipilih.</p>
            )}
          </div>

          <button
            type="button"
            onClick={handleUpload}
            disabled={status === "uploading" || !file || conflictRegulerDocs.length > 0}
            className="btn-primary-shadow mt-auto h-11 w-full rounded-xl brand-gradient text-[15px] font-semibold text-white transition-all hover:bg-sky-700 disabled:opacity-50 active:scale-[.99]"
          >
            {status === "uploading" ? "Mengunggah bukti rekognisi…" : "Upload Bukti Rekognisi"}
          </button>
        </section>

        {/* Syarat & Kriteria Rekognisi */}
        <section className="card-shadow min-h-[349px] self-start rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
          <h3 className="border-b border-slate-100 pb-3 text-base font-bold text-slate-900">
            Syarat &amp; Alur Sidang TA Rekognisi
          </h3>
          <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600">
            <div className="rounded-xl border border-sky-100 bg-sky-50 p-4">
              <span className="mb-1 block font-bold text-sky-900">1. Jalur Prestasi / Kompetisi:</span>
              <p>Juara 1, 2, atau 3 dalam lomba tingkat Nasional atau Internasional yang diselenggarakan oleh Puspresnas / Kemdikbudristek atau lembaga bereputasi terkait bidang IT/Informatika.</p>
            </div>
            <div className="rounded-xl border border-purple-100 bg-purple-50 p-4">
              <span className="mb-1 block font-bold text-purple-900">2. Jalur Publikasi Ilmiah:</span>
              <p>Publikasi pada jurnal terindeks Scopus / SINTA 1 atau 2, atau prosiding konferensi internasional terindeks IEEE / ACM sebagai penulis pertama atau kedua bersama Dosen Pembimbing.</p>
            </div>
            <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
              <span className="mb-1 block font-bold text-emerald-900">3. Penjadwalan &amp; Prasyarat:</span>
              <p>Setelah bukti rekognisi di-approve Admin TA dan Anda berstatus Lulus Sempro serta Lulus Semhas, jadwal Sidang Akhir Rekognisi (2 jam, 4 dosen) disusun bersama Jadwal TA dan tampil di menu Jadwal TA.</p>
            </div>
          </div>
        </section>
      </div>

      <DokumenListTable
        title="Daftar Dokumen Rekognisi Terunggah (SidangTA_Rekognisi)"
        subtitle="Klik Lihat untuk membuka preview PDF di aplikasi, Unduh untuk mengunduh PDF/DOC/DOCX, Upload Ulang untuk mengganti file yang ditolak, atau Hapus untuk menghapus file."
        documents={documents}
        loading={loadingDocs}
        kind="pendaftaran"
        showSidangMeta
        showStatus
        viewer={viewer}
        onDelete={handleDelete}
        deletingId={deletingId}
        onReupload={openReuploadModal}
      />

      <PdfPreviewModal previewState={viewer.previewState} onClose={viewer.closePreview} />

      {reuploadModalOpen && reuploadTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={closeReuploadModal}
        >
          <div
            className="flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-b border-slate-200 bg-slate-50 px-6 py-4">
              <h3 className="text-base font-bold text-slate-900">Upload Ulang Bukti Rekognisi</h3>
              <p className="mt-1 text-xs text-slate-500">Dokumen lama akan dihapus dan diganti dengan file baru</p>
            </div>

            <div className="space-y-4 p-6">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <p className="font-semibold">Dokumen yang akan diganti:</p>
                <p className="mt-1 font-mono text-[11px]">{reuploadTarget.nama_file}</p>
                <p className="mt-0.5">
                  <span className="font-semibold">Kategori:</span> {reuploadTarget.jenis_sidang}
                </p>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Pilih File Baru (PDF, DOC, atau DOCX)
                </label>
                <input
                  ref={reuploadInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => pickReuploadFile(e.target.files?.[0])}
                  className="block w-full text-xs text-slate-700 file:mr-4 file:rounded-lg file:border-0 file:bg-sky-50 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-sky-700 hover:file:bg-sky-100"
                />
              </div>

              {reuploadFile && (
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <FileText size={18} className="shrink-0 text-sky-600" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800">{reuploadFile.name}</p>
                    <p className="text-[11px] text-slate-500">{formatDocSize(reuploadFile.size)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReuploadFile(null);
                      if (reuploadInputRef.current) reuploadInputRef.current.value = "";
                    }}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {reuploadError && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-600">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>{reuploadError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
              <button
                type="button"
                onClick={closeReuploadModal}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleReuploadSubmit}
                disabled={reuploadStatus === "uploading" || !reuploadFile}
                className="rounded-xl brand-gradient px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-sky-600 disabled:opacity-50"
              >
                {reuploadStatus === "uploading" ? "Mengupload…" : "Upload Ulang"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
