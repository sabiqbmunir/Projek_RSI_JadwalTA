import { useEffect, useState } from "react";
import { Check, Download, ExternalLink, Eye, FileText, Trash2, X } from "lucide-react";
import { authApi } from "../api/auth.js";
import { launchFileFlyFromElement, launchFileFlyFromRect } from "../utils/flyToDownload.js";

export const MAX_DOC_SIZE = 20 * 1024 * 1024; // 20 MB
export const ALLOWED_DOC_EXT = [".pdf", ".doc", ".docx"];

export function formatDocSize(bytes) {
  const n = Number(bytes || 0);
  if (n === 0) return "0 B";
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}

export function formatUploadDate(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function validateClientDocumentFile(file) {
  if (!file) return "Pilih file terlebih dahulu.";
  const dotIdx = file.name.lastIndexOf(".");
  const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : "";
  if (!ALLOWED_DOC_EXT.includes(ext)) {
    return "Format file harus berupa PDF, DOC, atau DOCX.";
  }
  if (file.size === 0) {
    return "File tidak boleh kosong (0 byte).";
  }
  if (file.size > MAX_DOC_SIZE) {
    return "Ukuran file melebihi batas 20 MB.";
  }
  return "";
}

/**
 * Hook bersama untuk membuka preview PDF (via Blob + iframe terautentikasi),
 * mengunduh file PDF/DOC/DOCX, serta membersihkan ObjectURL agar tidak bocor memori.
 */
export function useDocumentViewer(onNotify) {
  const [previewState, setPreviewState] = useState({
    open: false,
    title: "",
    fileName: "",
    blobUrl: "",
    loading: false,
  });
  const [downloadingKey, setDownloadingKey] = useState(null);

  useEffect(() => {
    return () => {
      if (previewState.blobUrl) {
        URL.revokeObjectURL(previewState.blobUrl);
      }
    };
  }, [previewState.blobUrl]);

  const closePreview = () => {
    setPreviewState((prev) => {
      if (prev.blobUrl) URL.revokeObjectURL(prev.blobUrl);
      return { open: false, title: "", fileName: "", blobUrl: "", loading: false };
    });
  };

  const openPdfPreview = async (kind, doc) => {
    const id = doc.id_dokumen ?? doc.id_rekognisi;
    setPreviewState((prev) => {
      if (prev.blobUrl) URL.revokeObjectURL(prev.blobUrl);
      return {
        open: true,
        title: doc.jenis_dokumen || "Preview Dokumen",
        fileName: doc.nama_file,
        blobUrl: "",
        loading: true,
      };
    });

    try {
      const { blob } = await authApi.fetchDokumenFileBlob(kind, id, "inline", doc.jenis_sidang || "");
      const pdfBlob = new Blob([blob], { type: "application/pdf" });
      const blobUrl = URL.createObjectURL(pdfBlob);
      setPreviewState((prev) => ({
        ...prev,
        blobUrl,
        loading: false,
      }));
    } catch (err) {
      closePreview();
      if (onNotify) onNotify(err?.message || "Gagal membuka preview PDF.");
    }
  };

  const downloadDocument = async (kind, doc, sourceEl = null) => {
    const originRect = sourceEl?.getBoundingClientRect?.() || null;
    const id = doc.id_dokumen ?? doc.id_rekognisi;
    const key = `${kind}-${doc.jenis_sidang || ""}-${id}`;
    if (downloadingKey === key) return;
    setDownloadingKey(key);
    try {
      const { blob } = await authApi.fetchDokumenFileBlob(kind, id, "download", doc.jenis_sidang || "");
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = doc.nama_file || "dokumen";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      launchFileFlyFromRect(originRect);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal mengunduh dokumen.");
    } finally {
      setDownloadingKey(null);
    }
  };

  return {
    previewState,
    downloadingKey,
    closePreview,
    openPdfPreview,
    downloadDocument,
  };
}

export function PdfPreviewModal({ previewState, onClose }) {
  if (!previewState?.open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-slate-900">{previewState.fileName}</h3>
            <p className="text-[11px] text-slate-500">{previewState.title} · Preview PDF</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {previewState.blobUrl && (
              <>
                <a
                  href={previewState.blobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <ExternalLink size={13} />
                  <span>Tab Baru</span>
                </a>
                <a
                  href={previewState.blobUrl}
                  download={previewState.fileName}
                  onClick={(e) => launchFileFlyFromElement(e.currentTarget)}
                  className="inline-flex items-center gap-1.5 rounded-lg brand-gradient px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-600"
                >
                  <Download size={13} />
                  <span>Unduh</span>
                </a>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup preview PDF"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-700"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-100">
          {previewState.loading ? (
            <div className="flex h-full items-center justify-center text-xs font-medium text-slate-500">
              Memuat dokumen PDF dari server...
            </div>
          ) : (
            <iframe
              src={previewState.blobUrl}
              title={previewState.fileName}
              className="h-full w-full border-0"
            />
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Tabel daftar dokumen terunggah beserta aksi Lihat (PDF), Unduh, Upload Ulang (jika reject), dan Hapus.
 */
export function DokumenListTable({
  title,
  subtitle,
  documents = [],
  loading = false,
  kind = "pendaftaran",
  showStudent = false,
  showSidangMeta = true,
  showStatus = false,
  onUpdateStatus = null,
  updatingStatusId = null,
  viewer,
  onDelete,
  deletingId = null,
  onReupload = null,
  emptyText = null,
  footer = null,
}) {
  const [confirmId, setConfirmId] = useState(null);
  const hasStatusCol = showStatus || Boolean(onUpdateStatus);
  const totalCols = 4 + (showStudent ? 1 : 0) + (showSidangMeta ? 1 : 0) + (hasStatusCol ? 1 : 0);
  const minTableWidth =
    showStudent && hasStatusCol
      ? "min-w-[980px]"
      : hasStatusCol || showStudent
      ? "min-w-[820px]"
      : "min-w-[700px]";

  return (
    <section className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
      <div className="border-b border-slate-100 px-6 py-4">
        <h2 className="text-base font-bold text-slate-900">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>

      <div className="overflow-x-auto">
        <table className={`w-full ${minTableWidth} text-left text-xs`}>
          <thead className="border-b border-slate-200 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-600">
            <tr>
              <th className="min-w-[220px] px-5 py-3.5">Nama File</th>
              {showStudent && <th className="min-w-[140px] px-3 py-3.5">Mahasiswa</th>}
              {showSidangMeta && <th className="min-w-[140px] px-3 py-3.5">Kategori</th>}
              <th className="px-3 py-3.5 whitespace-nowrap">Format &amp; Ukuran</th>
              <th className="px-3 py-3.5 whitespace-nowrap">Tanggal Upload</th>
              {hasStatusCol && <th className="px-3 py-3.5 text-center whitespace-nowrap">Status</th>}
              <th className="px-5 py-3.5 text-right whitespace-nowrap">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {loading ? (
              <tr>
                <td colSpan={totalCols} className="px-6 py-8 text-center text-slate-400">
                  Memuat daftar dokumen dari SQL Server...
                </td>
              </tr>
            ) : documents.length === 0 ? (
              <tr>
                <td colSpan={totalCols} className="px-6 py-8 text-center text-slate-400">
                  {emptyText || "Belum ada dokumen yang diunggah."}
                </td>
              </tr>
            ) : (
              documents.map((doc) => {
                const docId = doc.id_dokumen ?? doc.id_rekognisi;
                const docRowKey = `${kind}-${doc.jenis_sidang || ""}-${docId}`;
                const extLower = String(doc.ekstensi_file || "").toLowerCase();
                const isPdf = extLower === "pdf";
                const isAvailable = doc.file_exists !== false;
                const isDownloading = viewer?.downloadingKey === docRowKey;
                const isDeleting = deletingId === docRowKey || deletingId === docId;
                const statusVal = String(doc.status || "").trim().toLowerCase();
                const statusBerkasVal = String(doc.status_berkas || "").trim().toLowerCase();
                const isUpdatingStatus =
                  Boolean(docId) && (updatingStatusId === docRowKey || updatingStatusId === docId);
                const isRejected = statusVal === "reject";
                const isReviewed = doc.is_reviewed === true;

                return (
                  <tr key={docRowKey} className="transition-colors hover:bg-slate-50/60">
                    <td className="px-5 py-3.5 align-top">
                      <div className="flex min-w-[220px] max-w-[280px] items-start gap-2.5">
                        <FileText size={16} className="mt-0.5 shrink-0 text-sky-600" />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-slate-900 [overflow-wrap:anywhere]">{doc.nama_file}</p>
                          <p className="mt-0.5 font-mono text-[10px] text-slate-400 [overflow-wrap:anywhere]">
                            {doc.lokasi_file}
                          </p>
                          {!isAvailable && (
                            <span className="mt-1 inline-block rounded bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 border border-amber-200">
                              File fisik belum ada di server (data awal DB)
                            </span>
                          )}
                          {isReviewed && onUpdateStatus && (
                            <span className="mt-1 inline-block rounded bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700 border border-blue-200">
                              ✓ Sudah direview • Menunggu mahasiswa upload ulang
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    {showStudent && (
                      <td className="min-w-[140px] px-3 py-3.5 align-top">
                        <p className="font-semibold text-slate-900">{doc.nama_mahasiswa || "-"}</p>
                        <p className="font-mono text-[11px] text-slate-500">{doc.nim}</p>
                      </td>
                    )}
                    {showSidangMeta && (
                      <td className="min-w-[140px] px-3 py-3.5 align-top">
                        <span className="inline-block rounded-md bg-sky-50 px-2 py-0.5 font-semibold text-sky-800 border border-sky-200">
                          {doc.jenis_sidang}
                        </span>
                        <p className="mt-1 text-[11px] text-slate-600">{doc.jenis_dokumen}</p>
                        {statusBerkasVal && (
                          <p className="mt-1 text-[10px] font-semibold">
                            <span className="text-slate-400">Berkas Induk: </span>
                            <span
                              className={
                                statusBerkasVal === "approve"
                                  ? "text-emerald-700"
                                  : "text-rose-600"
                              }
                            >
                              {statusBerkasVal === "approve" ? "Approved" : "Rejected"}
                            </span>
                          </p>
                        )}
                      </td>
                    )}
                    <td className="px-3 py-3.5 align-top whitespace-nowrap">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-bold uppercase text-slate-700">
                        {extLower || "-"}
                      </span>
                      <span className="ml-2 text-slate-500">{formatDocSize(doc.ukuran_file)}</span>
                    </td>
                    <td className="px-3 py-3.5 align-top whitespace-nowrap text-slate-500">
                      {formatUploadDate(doc.tanggal_upload)}
                    </td>
                    {hasStatusCol && (
                      <td className="px-3 py-3.5 align-top text-center whitespace-nowrap">
                        <div className="flex flex-col items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              statusVal === "approve"
                                ? "border-emerald-200 bg-emerald-100 text-emerald-800"
                                : statusVal === "reject"
                                ? "border-rose-200 bg-rose-100 text-rose-800"
                                : "border-slate-200 bg-slate-100 text-slate-600"
                            }`}
                          >
                            {statusVal === "approve"
                              ? "Approved"
                              : statusVal === "reject"
                              ? "Rejected"
                              : statusVal === "diproses"
                              ? "Diproses"
                              : "Menunggu"}
                          </span>

                          {onUpdateStatus && (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isUpdatingStatus || isReviewed}
                                onClick={() => onUpdateStatus(doc, "approve")}
                                title={isReviewed ? "Dokumen sudah direview. Menunggu mahasiswa upload ulang." : "Approve dokumen"}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                                  statusVal === "approve"
                                    ? "bg-emerald-600 text-white shadow-xs"
                                    : "border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white"
                                }`}
                              >
                                <Check size={12} />
                                <span>{isUpdatingStatus ? "..." : "Approve"}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isUpdatingStatus || isReviewed}
                                onClick={() => onUpdateStatus(doc, "reject")}
                                title={isReviewed ? "Dokumen sudah direview. Menunggu mahasiswa upload ulang." : "Reject dokumen"}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                                  statusVal === "reject"
                                    ? "bg-rose-600 text-white shadow-xs"
                                    : "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white"
                                }`}
                              >
                                <X size={12} />
                                <span>{isUpdatingStatus ? "..." : "Reject"}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    )}
                    <td className="px-5 py-3.5 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {isPdf && (
                          <button
                            type="button"
                            disabled={!isAvailable}
                            onClick={() => viewer?.openPdfPreview(kind, doc)}
                            title={isAvailable ? "Lihat PDF di aplikasi" : "File fisik tidak tersedia"}
                            className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 font-semibold text-sky-700 transition-colors hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Eye size={13} />
                            <span>Lihat</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!isAvailable || isDownloading}
                          onClick={(e) => viewer?.downloadDocument(kind, doc, e.currentTarget)}
                          title={isAvailable ? "Unduh dokumen" : "File fisik tidak tersedia"}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Download size={13} />
                          <span>{isDownloading ? "..." : "Unduh"}</span>
                        </button>
                        {onReupload && isRejected && (
                          <button
                            type="button"
                            onClick={() => onReupload(doc)}
                            title="Upload ulang dokumen yang ditolak"
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 font-semibold text-amber-700 transition-colors hover:bg-amber-100"
                          >
                            <FileText size={13} />
                            <span>Upload Ulang</span>
                          </button>
                        )}
                        {onDelete && (
                          confirmId === docRowKey ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={async () => {
                                  await onDelete(doc);
                                  setConfirmId(null);
                                }}
                                className="rounded-lg bg-rose-600 px-2.5 py-1.5 font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                              >
                                {isDeleting ? "..." : "Yakin Hapus"}
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setConfirmId(null)}
                                className="rounded-lg border border-slate-200 px-2 py-1.5 font-semibold text-slate-600 hover:bg-slate-100"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmId(docRowKey)}
                              title="Hapus dokumen"
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                            >
                              <Trash2 size={13} />
                              <span>Hapus</span>
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {footer}
    </section>
  );
}
