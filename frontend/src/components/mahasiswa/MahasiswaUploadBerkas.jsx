import { useCallback, useEffect, useRef, useState } from "react";
import { FolderOpen, FileText, Download, X, AlertCircle, RefreshCw } from "lucide-react";
import { authApi } from "../../api/auth.js";
import { downloadTemplate } from "../../utils/downloadHelper.js";
import { launchFileFlyFromRect } from "../../utils/flyToDownload.js";
import {
  DokumenListTable,
  PdfPreviewModal,
  formatDocSize,
  useDocumentViewer,
  validateClientDocumentFile,
} from "../DokumenShared.jsx";

/* ---------- Komponen UploadCard ---------- */
function UploadCard({
  title = "Upload Berkas Pendaftaran",
  jenisSidang = "Sempro",
  jenisDokumen = "Berkas Pendaftaran",
  onUploaded,
  onNotify,
}) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | uploading | done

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
      setError("Pilih file terlebih dahulu.");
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
        jenis_sidang: jenisSidang,
        jenis_dokumen: jenisDokumen,
      });
      setStatus("done");
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      if (onUploaded) await onUploaded();
      if (onNotify) {
        onNotify(res?.message || `${jenisDokumen} berhasil diunggah ke server!`);
      }
    } catch (err) {
      setStatus("idle");
      const msg = err?.message || "Gagal mengunggah dokumen ke server.";
      setError(msg);
      if (onNotify) onNotify(msg);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const templateType = jenisSidang === 'Sempro' ? 'sempro' : 'sidang-ta';
      await downloadTemplate(templateType);
      if (onNotify) {
        onNotify('Template berhasil diunduh!');
      }
    } catch (err) {
      const msg = err?.message || 'Gagal mengunduh template';
      setError(msg);
      if (onNotify) onNotify(msg);
    }
  };

  return (
    <section className="card-shadow flex flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
      <h2 className="border-b border-slate-100 pb-4 text-[19px] font-bold text-slate-900">
        {title}
      </h2>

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

      {/* File info / status */}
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
            Dokumen berhasil diunggah dan tersimpan di server. Silakan cek daftar di bawah.
          </p>
        ) : (
          <p className="text-xs text-slate-400 italic">Belum ada file dipilih.</p>
        )}
      </div>

      <button
        type="button"
        onClick={handleUpload}
        disabled={status === "uploading" || !file}
        className="btn-primary-shadow mt-auto h-11 w-full rounded-xl brand-gradient text-[15px] font-semibold text-white transition-all hover:bg-sky-700 disabled:opacity-50 active:scale-[.99]"
      >
        {status === "uploading" ? "Mengunggah berkas…" : "Upload File Sekarang"}
      </button>
    </section>
  );
}

/* ---------- Komponen TemplateCard ---------- */
function TemplateCard({ name, subtitle = "DOC • Form Pendaftaran", jenisSidang, onNotify }) {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async (e) => {
    const originRect = e?.currentTarget?.getBoundingClientRect?.() || null;
    setDownloading(true);
    try {
      const templateType = jenisSidang === 'Sempro' ? 'sempro' : 'sidang-ta';
      await downloadTemplate(templateType);
      launchFileFlyFromRect(originRect);
      if (onNotify) {
        onNotify('Template berhasil diunduh!');
      }
    } catch (err) {
      const msg = err?.message || 'Gagal mengunduh template';
      if (onNotify) {
        onNotify(msg);
      }
      console.error('Download template error:', err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="card-shadow min-h-[349px] self-start rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-5 py-4">
        <div>
          <p className="text-sm font-bold text-slate-900">{name}</p>
          <p className="mt-1 text-xs font-semibold text-slate-500">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="inline-flex items-center gap-1.5 rounded-lg brand-gradient px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-600 active:scale-[.98] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download size={14} />
          <span>{downloading ? 'Mengunduh...' : 'Unduh'}</span>
        </button>
      </div>

      <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-5 text-xs leading-relaxed text-slate-500">
        <h4 className="mb-2 font-bold text-slate-700">Petunjuk Pengunggahan Berkas:</h4>
        <ul className="list-disc space-y-1 pl-4">
          <li>Unduh template resmi di atas dan isi data secara lengkap.</li>
          <li>Pastikan dokumen telah ditandatangani oleh Dosen Pembimbing (jika diwajibkan).</li>
          <li>
            Simpan kembali dalam format <strong>PDF</strong>, <strong>DOC</strong>, atau{" "}
            <strong>DOCX</strong> sebelum diunggah.
          </li>
          <li>Ukuran maksimal berkas adalah <strong>20 MB</strong>.</li>
        </ul>
      </div>
    </section>
  );
}

/* ---------- Main Component Upload Berkas ---------- */
export default function MahasiswaUploadBerkas({ type = "semhas", onNotify }) {
  const titles = {
    sempro: {
      label: "Seminar Proposal (Sempro)",
      template: "Template Pendaftaran Sempro",
      templateSubtitle: "DOC • Form Pendaftaran",
      jenisSidang: "Sempro",
      docLabelPrimary: "Berkas Pendaftaran",
      docLabelSecondary: "Turnitin",
    },
    semhas: {
      label: "Seminar Hasil (Semhas)",
      template: "Template Pendaftaran Semhas",
      templateSubtitle: "DOC • Form Pendaftaran",
      jenisSidang: "Semhas",
      docLabelPrimary: "Berkas Pendaftaran",
      docLabelSecondary: "Turnitin",
    },
    sidang: {
      label: "Sidang Tugas Akhir (Sidang TA)",
      template: "Template Pendaftaran Sidang TA",
      templateSubtitle: "DOC • FORM TA-08 • Form Pendaftaran",
      jenisSidang: "Sidang TA",
      docLabelPrimary: "Berkas Pendaftaran",
      docLabelSecondary: "Turnitin",
    },
  };

  const info = titles[type] || titles.semhas;
  const [documents, setDocuments] = useState([]);
  const [conflictRekognisiDocs, setConflictRekognisiDocs] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [reuploadModalOpen, setReuploadModalOpen] = useState(false);
  const [reuploadTarget, setReuploadTarget] = useState(null);
  const [reuploadFile, setReuploadFile] = useState(null);
  const [reuploadError, setReuploadError] = useState("");
  const [reuploadStatus, setReuploadStatus] = useState("idle");
  const reuploadInputRef = useRef(null);
  const viewer = useDocumentViewer(onNotify);

  const loadDocuments = useCallback(async () => {
    setLoadingDocs(true);
    try {
      const requests = [authApi.getDokumenPendaftaranList({ jenis_sidang: info.jenisSidang })];
      if (type === "sidang") {
        requests.push(authApi.getDokumenPendaftaranList({ jenis_sidang: "SidangTA_Rekognisi" }));
      }
      const [res, rekRes] = await Promise.all(requests);
      if (Array.isArray(res?.data)) {
        setDocuments(res.data);
      }
      setConflictRekognisiDocs(type === "sidang" && Array.isArray(rekRes?.data) ? rekRes.data : []);
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal memuat daftar dokumen.");
    } finally {
      setLoadingDocs(false);
    }
  }, [info.jenisSidang, type, onNotify]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const handleDeleteDocument = async (doc) => {
    const targetJenisSidang = doc.jenis_sidang || info.jenisSidang;
    const actionKey = `pendaftaran-${targetJenisSidang}-${doc.id_dokumen}`;
    setDeletingId(actionKey);
    try {
      const res = await authApi.deleteDokumenPendaftaran(doc.id_dokumen, targetJenisSidang);
      await loadDocuments();
      if (onNotify) onNotify(res?.message || `Dokumen "${doc.nama_file}" berhasil dihapus.`);
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal menghapus dokumen.");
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
    if (!reuploadFile) {
      setReuploadError("Pilih file terlebih dahulu.");
      return;
    }
    if (!reuploadTarget) {
      setReuploadError("Target dokumen tidak valid.");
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
        jenis_sidang: reuploadTarget.jenis_sidang || info.jenisSidang,
        jenis_dokumen: reuploadTarget.jenis_dokumen,
      });
      setReuploadStatus("done");
      closeReuploadModal();
      await loadDocuments();
      if (onNotify) {
        onNotify(res?.message || `Dokumen "${reuploadTarget.jenis_dokumen}" berhasil diupload ulang! Dokumen lama telah dihapus.`);
      }
    } catch (err) {
      setReuploadStatus("idle");
      const msg = err?.message || "Gagal mengupload ulang dokumen ke server.";
      setReuploadError(msg);
      if (onNotify) onNotify(msg);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header Card */}
      <div className="card-shadow flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-8 py-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Upload Berkas — {info.label}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {type === "semhas"
              ? "Semhas tidak dijadwalkan secara khusus, namun berkas pendaftaran & Turnitin tetap wajib diunggah dan disetujui Admin TA sebagai syarat Sidang TA."
              : type === "sidang"
              ? "Unggah berkas pendaftaran & Turnitin Sidang TA reguler (maks 1 jalur sidang akhir: reguler ATAU rekognisi). File disimpan di folder server."
              : "Silakan unggah dokumen PDF, DOC, atau DOCX. File disimpan aman di folder server dan metadatanya tercatat di SQL Server."}
          </p>
        </div>
        <button
          type="button"
          onClick={loadDocuments}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
        >
          <RefreshCw size={14} />
          <span>Segarkan</span>
        </button>
      </div>

      {type === "sidang" && conflictRekognisiDocs.length > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-xs font-medium text-amber-900"
        >
          <AlertCircle size={16} className="mt-0.5 shrink-0 text-amber-600" />
          <span>
            Anda sudah mengunggah berkas jalur <strong>Sidang TA Rekognisi</strong>. Mahasiswa hanya dapat memilih{" "}
            <strong>satu jalur sidang akhir</strong> (Reguler atau Rekognisi). Hapus berkas di menu{" "}
            <em>Rekognisi Sidang TA</em> terlebih dahulu bila ingin mendaftar jalur Sidang TA Reguler.
          </span>
        </div>
      )}

      {/* Grid: 2 Upload Cards on the left + 1 Template Card on the right (hanya untuk Sempro) */}
      <div className="grid items-start gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
        <div className="flex flex-col gap-8">
          <UploadCard
            key={`${type}-1`}
            title="Upload Berkas Pendaftaran"
            jenisSidang={info.jenisSidang}
            jenisDokumen={info.docLabelPrimary}
            onUploaded={loadDocuments}
            onNotify={onNotify}
          />
          <UploadCard
            key={`${type}-2`}
            title="Upload Berkas Persyaratan / Turnitin"
            jenisSidang={info.jenisSidang}
            jenisDokumen={info.docLabelSecondary}
            onUploaded={loadDocuments}
            onNotify={onNotify}
          />
        </div>

        {/* Template Card - Untuk Sempro dan Sidang TA */}
        {(type === 'sempro' || type === 'sidang') && (
          <TemplateCard
            name={info.template}
            subtitle={info.templateSubtitle}
            jenisSidang={info.jenisSidang}
            onNotify={onNotify}
          />
        )}
      </div>

      <DokumenListTable
        title={`Daftar Dokumen Terunggah (${info.jenisSidang})`}
        subtitle="Klik Lihat untuk membuka preview PDF di aplikasi, Unduh untuk mengunduh PDF/DOC/DOCX, Upload Ulang untuk mengganti dokumen yang ditolak, atau Hapus untuk menghapus file."
        documents={documents}
        loading={loadingDocs}
        kind="pendaftaran"
        showStatus
        viewer={viewer}
        onDelete={handleDeleteDocument}
        deletingId={deletingId}
        onReupload={openReuploadModal}
      />

      <PdfPreviewModal previewState={viewer.previewState} onClose={viewer.closePreview} />

      {/* Re-upload Modal */}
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
              <h3 className="text-base font-bold text-slate-900">Upload Ulang Dokumen</h3>
              <p className="mt-1 text-xs text-slate-500">
                Dokumen lama akan dihapus dan diganti dengan file baru
              </p>
            </div>

            <div className="p-6 space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <p className="font-semibold">Dokumen yang akan diganti:</p>
                <p className="mt-1 font-mono text-[11px]">{reuploadTarget.nama_file}</p>
                <p className="mt-0.5">
                  <span className="font-semibold">Kategori:</span> {reuploadTarget.jenis_dokumen}
                </p>
                <p className="mt-0.5">
                  <span className="font-semibold">Status:</span>{" "}
                  <span className="rounded bg-rose-100 px-1.5 py-0.5 font-semibold text-rose-700">
                    Rejected
                  </span>
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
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

            <div className="flex gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
              <button
                type="button"
                onClick={closeReuploadModal}
                disabled={reuploadStatus === "uploading"}
                className="flex-1 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleReuploadSubmit}
                disabled={reuploadStatus === "uploading" || !reuploadFile}
                className="flex-1 rounded-lg brand-gradient px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {reuploadStatus === "uploading" ? "Mengunggah..." : "Upload Sekarang"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
