import { useState } from "react";
import { Check, Download, Eye, Pencil, RefreshCw, Trash2, UserPlus, X } from "lucide-react";
import { authApi } from "../../api/auth.js";
import { jadwalRekognisiApi } from "../../api/jadwalRekognisi.js";
import { PdfPreviewModal, useDocumentViewer } from "../DokumenShared.jsx";
import { DeadlineInfo, HasilInfo, StatusJadwalBadge, formatHari, useJadwalRekognisi } from "../RekognisiShared.jsx";

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-sky-500/10";
const btnKecil =
  "inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors disabled:opacity-50";
const btnNetral = `${btnKecil} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const btnUtama = `${btnKecil} border-transparent brand-gradient text-white`;

/** Tanggal WIB hari ini + n hari, YYYY-MM-DD. */
const hariWib = (n = 0) => new Date(Date.now() + 7 * 3600000 + n * 86400000).toISOString().slice(0, 10);

function Header({ title, subtitle, onRefresh }) {
  return (
    <div className="card-shadow flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white px-8 py-5 shadow-xs sm:flex-row sm:items-center">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
      </div>
      <button
        type="button"
        onClick={onRefresh}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
      >
        <RefreshCw size={14} />
        <span>Segarkan</span>
      </button>
    </div>
  );
}

function Modal({ title, subtitle, onClose, children }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ModalFooter({ error, saving, label, onClose }) {
  return (
    <>
      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-600">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
          Batal
        </button>
        <button type="submit" disabled={saving} className="rounded-xl brand-gradient px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
          {saving ? "Menyimpan..." : label}
        </button>
      </div>
    </>
  );
}

/** Pembungkus simpan form: status menyimpan, pesan galat, lalu tutup dan segarkan. */
function useSimpan({ onSaved, onNotify }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const simpan = async (apiCall) => {
    setSaving(true);
    setError("");
    try {
      const res = await apiCall();
      if (onNotify) onNotify(res?.message || "Berhasil disimpan.");
      onSaved();
    } catch (err) {
      setError(err?.message || "Gagal menyimpan.");
      setSaving(false);
    }
  };
  return { saving, error, simpan };
}

function JadwalModal({ row, dosenList, onClose, onSaved, onNotify }) {
  const [form, setForm] = useState({
    nip: row.nip || "",
    tanggal_mulai: row.tanggal_mulai || hariWib(),
    deadline: row.deadline || hariWib(7),
  });
  const { saving, error, simpan } = useSimpan({ onSaved, onNotify });
  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const minDeadline = form.tanggal_mulai > hariWib() ? form.tanggal_mulai : hariWib();

  const submit = (e) => {
    e.preventDefault();
    simpan(() =>
      row.id_jadwal_rekognisi
        ? jadwalRekognisiApi.update(row.id_jadwal_rekognisi, form)
        : jadwalRekognisiApi.create({ id_rekognisi: row.id_rekognisi, ...form })
    );
  };

  return (
    <Modal
      title={row.id_jadwal_rekognisi ? "Ubah Jadwal Rekognisi" : "Tugaskan Dosen Penilai"}
      subtitle={`${row.nama_mahasiswa} (${row.nim})`}
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-xs font-semibold text-slate-700">
          Dosen Penilai
          <select required value={form.nip} onChange={set("nip")} className={`${inputClass} mt-1.5`}>
            <option value="">Pilih dosen</option>
            {dosenList.map((d) => (
              <option key={d.nip} value={d.nip}>
                {d.nama}
                {d.kepakaran ? ` (${d.kepakaran})` : ""}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-semibold text-slate-700">
            Tanggal Mulai
            <input required type="date" value={form.tanggal_mulai} onChange={set("tanggal_mulai")} className={`${inputClass} mt-1.5`} />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Deadline
            <input required type="date" min={minDeadline} value={form.deadline} onChange={set("deadline")} className={`${inputClass} mt-1.5`} />
          </label>
        </div>
        <p className="text-[11px] text-slate-500">Rekognisi cukup memakai rentang hari, tanpa jam dan ruangan.</p>
        <ModalFooter error={error} saving={saving} label="Simpan Jadwal" onClose={onClose} />
      </form>
    </Modal>
  );
}

function NilaiModal({ row, onClose, onSaved, onNotify }) {
  const [hasil, setHasil] = useState(row.hasil || "");
  const [catatan, setCatatan] = useState(row.catatan || "");
  const { saving, error, simpan } = useSimpan({ onSaved, onNotify });

  const submit = (e) => {
    e.preventDefault();
    simpan(() => jadwalRekognisiApi.nilai(row.id_jadwal_rekognisi, { hasil, catatan }));
  };

  return (
    <Modal title="Penilaian Rekognisi" subtitle={`${row.nama_mahasiswa} (${row.nim})`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <fieldset>
          <legend className="text-xs font-semibold text-slate-700">Hasil</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {["Layak", "Tidak Layak"].map((opsi) => (
              <label
                key={opsi}
                className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                  hasil === opsi ? "border-sky-500 bg-sky-50 text-sky-900" : "border-slate-200 text-slate-700"
                }`}
              >
                <input required type="radio" name="hasil" value={opsi} checked={hasil === opsi} onChange={() => setHasil(opsi)} />
                {opsi}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block text-xs font-semibold text-slate-700">
          Catatan {hasil === "Tidak Layak" ? "(wajib)" : "(opsional)"}
          <textarea
            rows={4}
            maxLength={500}
            required={hasil === "Tidak Layak"}
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            className={`${inputClass} mt-1.5`}
          />
        </label>
        <ModalFooter error={error} saving={saving} label="Simpan Penilaian" onClose={onClose} />
      </form>
    </Modal>
  );
}

function Tabel({ columns, rows, loading, error, emptyText, renderRow }) {
  const pesan = loading ? "Memuat jadwal rekognisi..." : error || (rows.length === 0 ? emptyText : "");
  return (
    <div className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-600">
            <tr>
              {columns.map((c) => (
                <th key={c} className="px-4 py-3.5">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {pesan ? (
              <tr>
                <td colSpan={columns.length} className={`px-6 py-8 text-center ${error && !loading ? "text-red-600" : "text-slate-400"}`}>
                  {pesan}
                </td>
              </tr>
            ) : (
              rows.map(renderRow)
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Mahasiswa({ row }) {
  return (
    <>
      <span className="block font-semibold text-slate-900">{row.nama_mahasiswa}</span>
      <span className="font-mono text-[11px] text-slate-500">{row.nim}</span>
    </>
  );
}

function Dokumen({ row, viewer }) {
  const isPdf = String(row.ekstensi_file || "").toLowerCase() === "pdf";
  return (
    <div className="max-w-[220px]">
      <p className="[overflow-wrap:anywhere]">{row.nama_file}</p>
      <div className="mt-1.5 flex gap-1.5">
        {isPdf && (
          <button type="button" className={btnNetral} onClick={() => viewer.openPdfPreview("rekognisi", row)}>
            <Eye size={12} /> Lihat
          </button>
        )}
        <button type="button" className={btnNetral} onClick={(e) => viewer.downloadDocument("rekognisi", row, e.currentTarget)}>
          <Download size={12} /> Unduh
        </button>
      </div>
    </div>
  );
}

const td = "px-4 py-3.5 align-top";

export function AdminJadwalRekognisiView({ dosenList = [], onNotify }) {
  const { rows, loading, error, refresh } = useJadwalRekognisi(onNotify);
  const viewer = useDocumentViewer(onNotify);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null); // { id, aksi: "hapus" | "approve" | "reject" }
  const [busyId, setBusyId] = useState(null);

  const jalankan = async (row, aksi) => {
    setBusyId(row.id_rekognisi);
    try {
      const res =
        aksi === "hapus"
          ? await jadwalRekognisiApi.remove(row.id_jadwal_rekognisi)
          : await authApi.updateRekognisiStatus(row.id_rekognisi, aksi);
      if (onNotify) onNotify(res?.message || "Berhasil.");
      await refresh();
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Aksi gagal.");
    } finally {
      setBusyId(null);
      setConfirm(null);
    }
  };

  const aksi = (row) => {
    if (row.status_dokumen) {
      return (
        <span className={`font-bold ${row.status_dokumen === "approve" ? "text-emerald-700" : "text-red-700"}`}>
          {row.status_dokumen === "approve" ? "Disetujui" : "Ditolak"}
        </span>
      );
    }
    const busy = busyId === row.id_rekognisi;
    if (confirm?.id === row.id_rekognisi) {
      const teks = {
        hapus: "Hapus jadwal ini?",
        approve: "Setujui? Status mahasiswa menjadi Lulus Sidang Akhir.",
        reject: "Tolak dokumen ini?",
      }[confirm.aksi];
      return (
        <div className="max-w-[200px]">
          <p className="mb-1.5 text-[11px] font-semibold">{teks}</p>
          <div className="flex gap-1.5">
            <button type="button" disabled={busy} className={btnUtama} onClick={() => jalankan(row, confirm.aksi)}>
              Ya
            </button>
            <button type="button" disabled={busy} className={btnNetral} onClick={() => setConfirm(null)}>
              Batal
            </button>
          </div>
        </div>
      );
    }
    const minta = (nama) => () => setConfirm({ id: row.id_rekognisi, aksi: nama });
    if (!row.id_jadwal_rekognisi) {
      return (
        <button type="button" className={btnUtama} onClick={() => setEditing(row)}>
          <UserPlus size={12} /> Tugaskan Dosen
        </button>
      );
    }
    if (!row.hasil) {
      return (
        <div className="flex gap-1.5">
          <button type="button" className={btnNetral} onClick={() => setEditing(row)}>
            <Pencil size={12} /> Ubah
          </button>
          <button type="button" className={btnNetral} onClick={minta("hapus")}>
            <Trash2 size={12} /> Hapus
          </button>
        </div>
      );
    }
    return (
      <div className="flex gap-1.5">
        <button type="button" className={btnUtama} onClick={minta("approve")}>
          <Check size={12} /> Approve
        </button>
        <button type="button" className={btnNetral} onClick={minta("reject")}>
          <X size={12} /> Reject
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <Header
        title="Jadwal Rekognisi"
        subtitle="Tugaskan dosen penilai beserta rentang hari dan deadline. Dokumen bisa disetujui setelah dosen menilai."
        onRefresh={refresh}
      />
      <Tabel
        columns={["Mahasiswa", "Dokumen", "Dosen Penilai", "Mulai", "Deadline", "Status", "Hasil", "Aksi"]}
        rows={rows}
        loading={loading}
        error={error}
        emptyText="Belum ada mahasiswa yang mengunggah bukti rekognisi."
        renderRow={(row) => (
          <tr key={row.id_rekognisi} className="hover:bg-slate-50/60">
            <td className={td}><Mahasiswa row={row} /></td>
            <td className={td}><Dokumen row={row} viewer={viewer} /></td>
            <td className={td}>{row.nama_dosen || "-"}</td>
            <td className={`${td} whitespace-nowrap`}>{formatHari(row.tanggal_mulai)}</td>
            <td className={td}><DeadlineInfo row={row} /></td>
            <td className={td}><StatusJadwalBadge status={row.status_jadwal} /></td>
            <td className={td}><HasilInfo row={row} /></td>
            <td className={td}>{aksi(row)}</td>
          </tr>
        )}
      />
      {editing && (
        <JadwalModal
          row={editing}
          dosenList={dosenList}
          onNotify={onNotify}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}
      <PdfPreviewModal previewState={viewer.previewState} onClose={viewer.closePreview} />
    </div>
  );
}

export function DosenRekognisiView({ onNotify }) {
  const { rows, loading, error, refresh } = useJadwalRekognisi(onNotify);
  const viewer = useDocumentViewer(onNotify);
  const [menilai, setMenilai] = useState(null);

  return (
    <div className="space-y-6">
      <Header
        title="Penilaian Rekognisi"
        subtitle="Dokumen rekognisi mahasiswa yang ditugaskan kepada Anda. Nilai sebelum deadline."
        onRefresh={refresh}
      />
      <Tabel
        columns={["Mahasiswa", "Dokumen", "Mulai", "Deadline", "Status", "Hasil Anda", "Aksi"]}
        rows={rows}
        loading={loading}
        error={error}
        emptyText="Belum ada dokumen rekognisi yang ditugaskan kepada Anda."
        renderRow={(row) => (
          <tr key={row.id_rekognisi} className="hover:bg-slate-50/60">
            <td className={td}><Mahasiswa row={row} /></td>
            <td className={td}><Dokumen row={row} viewer={viewer} /></td>
            <td className={`${td} whitespace-nowrap`}>{formatHari(row.tanggal_mulai)}</td>
            <td className={td}><DeadlineInfo row={row} /></td>
            <td className={td}><StatusJadwalBadge status={row.status_jadwal} /></td>
            <td className={td}><HasilInfo row={row} /></td>
            <td className={td}>
              {row.status_dokumen || row.status_jadwal === "Belum Dimulai" ? (
                <span className="text-slate-400">-</span>
              ) : (
                <button type="button" className={row.hasil ? btnNetral : btnUtama} onClick={() => setMenilai(row)}>
                  <Pencil size={12} /> {row.hasil ? "Ubah Nilai" : "Nilai"}
                </button>
              )}
            </td>
          </tr>
        )}
      />
      {menilai && (
        <NilaiModal
          row={menilai}
          onNotify={onNotify}
          onClose={() => setMenilai(null)}
          onSaved={() => {
            setMenilai(null);
            refresh();
          }}
        />
      )}
      <PdfPreviewModal previewState={viewer.previewState} onClose={viewer.closePreview} />
    </div>
  );
}
