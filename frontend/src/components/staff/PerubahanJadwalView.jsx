import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, CheckCircle2, RefreshCw, Undo2, X } from "lucide-react";
import { perubahanJadwalApi } from "../../api/perubahanJadwal.js";
import { authApi } from "../../api/auth.js";
import { useSesiList } from "../../hooks/useSesiList.js";
import { DosenJadwalView } from "./StaffViews.jsx";

const formatHari = (tgl) =>
  tgl
    ? new Date(`${tgl}T00:00:00Z`).toLocaleDateString("id-ID", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "-";

export const PINDAH = "Pindah Jadwal";
export const GANTI = "Ganti Penguji";

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-sky-500/10 disabled:bg-slate-50 disabled:text-slate-500";
const btnKecil =
  "inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors disabled:opacity-50";
const btnNetral = `${btnKecil} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const btnUtama = `${btnKecil} border-transparent brand-gradient text-white`;
const td = "px-4 py-3.5 align-top";

/** Tanggal WIB hari ini, YYYY-MM-DD. */
const hariIniWib = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const hariKerja = (tgl) => {
  const h = new Date(`${tgl}T00:00:00Z`).getUTCDay();
  return h !== 0 && h !== 6;
};

/** "1302" -> "Ruang 1302"; "Ruang Sidang A" tetap. */
const namaRuang = (nama) => (/^ruang\b/i.test(nama || "") ? nama : `Ruang ${nama}`);

const slotLabel = (tanggal, sesi, jamMulai, jamSelesai) =>
  `${formatHari(tanggal)}, ${sesi || "-"}${jamMulai ? ` (${jamMulai}-${jamSelesai})` : ""}`;

const STATUS_CLASS = {
  Menunggu: "border-amber-200 bg-amber-50 text-amber-800",
  Disetujui: "border-emerald-200 bg-emerald-50 text-emerald-800",
  Ditolak: "border-red-200 bg-red-50 text-red-700",
  Ditarik: "border-slate-200 bg-slate-100 text-slate-600",
};

function StatusBadge({ status }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-bold ${STATUS_CLASS[status] || STATUS_CLASS.Ditarik}`}>
      {status}
    </span>
  );
}

function Modal({ title, subtitle, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`max-h-[90vh] w-full ${wide ? "max-w-lg" : "max-w-md"} overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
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

function Footer({ error, saving, label, onClose, danger = false, disabled = false }) {
  return (
    <>
      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-600">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
        <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
          Batal
        </button>
        <button
          type="submit"
          disabled={saving || disabled}
          className={`rounded-xl px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${danger ? "bg-red-600 hover:bg-red-700" : "brand-gradient"}`}
        >
          {saving ? "Menyimpan..." : label}
        </button>
      </div>
    </>
  );
}

/** Pembungkus simpan form: status menyimpan, pesan galat, lalu notifikasi dan tutup. */
function useSimpan({ onSaved, onNotify }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const simpan = async (apiCall) => {
    setSaving(true);
    setError("");
    try {
      const res = await apiCall();
      if (onNotify) onNotify(res?.message || "Berhasil disimpan.");
      onSaved(res);
    } catch (err) {
      setError(err?.message || "Gagal menyimpan.");
      setSaving(false);
    }
  };
  return { saving, error, simpan };
}

/** Ringkasan jadwal yang sedang berlaku, ditampilkan di atas setiap form. */
function JadwalSekarang({ jadwal }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
      <p className="font-semibold text-slate-900">Jadwal sekarang</p>
      <p className="mt-0.5">
        {slotLabel(jadwal.tanggal, jadwal.nama_sesi, jadwal.jam_mulai, jadwal.jam_selesai)}, {namaRuang(jadwal.nama_ruangan)}
      </p>
      {jadwal.penguji_list?.length > 0 && (
        <p className="mt-0.5 text-slate-500">
          {jadwal.penguji_list.map((p) => `${p.nama}${p.peran === "Pembimbing" ? " (Pembimbing)" : ""}`).join(", ")}
        </p>
      )}
    </div>
  );
}

function PilihJenis({ value, onChange, disabled, labels }) {
  return (
    <fieldset>
      <legend className="text-xs font-semibold text-slate-700">Jenis perubahan</legend>
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        {[PINDAH, GANTI].map((opsi) => (
          <label
            key={opsi}
            className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs ${
              value === opsi ? "border-sky-500 bg-sky-50 text-sky-900" : "border-slate-200 text-slate-700"
            } ${disabled ? "cursor-default opacity-80" : "cursor-pointer"}`}
          >
            <input type="radio" name="jenis" value={opsi} checked={value === opsi} disabled={disabled} onChange={() => onChange(opsi)} className="mt-0.5" />
            <span>
              <span className="block font-semibold">{labels[opsi][0]}</span>
              <span className="text-[11px] text-slate-500">{labels[opsi][1]}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function PilihSlot({ form, set, sesiList, ruanganList = null, butuhDuaSesi = false }) {
  const bukanHariKerja = form.tanggal && !hariKerja(form.tanggal);
  const opsiSesi = useMemo(() => {
    if (!butuhDuaSesi) {
      return sesiList.map((s) => ({
        id_sesi: s.id_sesi,
        label: `${s.nama_sesi} (${s.jam_mulai}-${s.jam_selesai})`,
      }));
    }
    return sesiList
      .slice(0, -1)
      .map((s, idx) => {
        const next = sesiList[idx + 1];
        if (!next || next.jam_mulai !== s.jam_selesai || Number(next.id_sesi) !== Number(s.id_sesi) + 1) return null;
        return {
          id_sesi: s.id_sesi,
          label: `${s.nama_sesi} - ${next.nama_sesi} (${s.jam_mulai}-${next.jam_selesai})`,
        };
      })
      .filter(Boolean);
  }, [sesiList, butuhDuaSesi]);

  return (
    <div className={`grid gap-3 ${ruanganList ? "grid-cols-3" : "grid-cols-2"}`}>
      <label className="block text-xs font-semibold text-slate-700">
        Tanggal baru
        <input required type="date" min={hariIniWib()} value={form.tanggal} onChange={set("tanggal")} className={`${inputClass} mt-1.5`} />
        {bukanHariKerja && <span className="mt-1 block text-[11px] font-semibold text-red-600">Pilih hari kerja (Senin-Jumat)</span>}
      </label>
      <label className="block text-xs font-semibold text-slate-700">
        {butuhDuaSesi ? "Sesi (2 Jam)" : "Sesi"}
        <select required value={form.id_sesi} onChange={set("id_sesi")} className={`${inputClass} mt-1.5`}>
          <option value="">Pilih sesi</option>
          {opsiSesi.map((s) => (
            <option key={s.id_sesi} value={s.id_sesi}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      {ruanganList && (
        <label className="block text-xs font-semibold text-slate-700">
          Ruangan
          <select required value={form.id_ruangan} onChange={set("id_ruangan")} className={`${inputClass} mt-1.5`}>
            <option value="">Pilih ruangan</option>
            {ruanganList.map((r) => (
              <option key={r.id_ruangan} value={r.id_ruangan}>
                {r.nama_ruangan}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

function HasilCek({ hasil }) {
  if (!hasil) return null;
  return (
    <div className="space-y-1.5 text-xs">
      {hasil.bentrok.length === 0 ? (
        <p className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 font-semibold text-emerald-800">
          <CheckCircle2 size={14} /> Tidak ada bentrok ruangan, dosen, atau mahasiswa.
        </p>
      ) : (
        hasil.bentrok.map((b) => (
          <p key={b} className="rounded-lg border border-red-200 bg-red-50 p-2.5 font-semibold text-red-700">
            {b}
          </p>
        ))
      )}
      {hasil.peringatan.map((p) => (
        <p key={p} className="flex gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-800">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {p}
        </p>
      ))}
    </div>
  );
}

/* ====================================================================
   DOSEN: ajukan perubahan + daftar pengajuan sendiri
   ==================================================================== */

const LABEL_DOSEN = {
  [PINDAH]: ["Pindah jadwal", "Ada jadwal mendadak, usulkan waktu lain"],
  [GANTI]: ["Tidak bisa menguji", "Admin mencarikan penguji pengganti"],
};

function AjukanModal({ jadwal, nipSaya, onClose, onSaved, onNotify }) {
  const { sesiList } = useSesiList();
  const saya = jadwal.penguji_list?.find((p) => p.nip === nipSaya);
  const pembimbing = saya?.peran === "Pembimbing";
  const [form, setForm] = useState({ jenis: PINDAH, tanggal: "", id_sesi: "", alasan: "" });
  const { saving, error, simpan } = useSimpan({ onSaved, onNotify });
  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const data = { id_jadwal: jadwal.id_jadwal, jenis: form.jenis, alasan: form.alasan };
    if (form.jenis === PINDAH) Object.assign(data, { tanggal: form.tanggal, id_sesi: Number(form.id_sesi) });
    simpan(() => perubahanJadwalApi.ajukan(data));
  };

  return (
    <Modal title="Ajukan Perubahan Jadwal" subtitle={`${jadwal.jenis_sidang} ${jadwal.nama_mahasiswa} (${jadwal.nim})`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <JadwalSekarang jadwal={jadwal} />
        <PilihJenis
          value={form.jenis}
          onChange={(jenis) => setForm((prev) => ({ ...prev, jenis }))}
          disabled={pembimbing}
          labels={LABEL_DOSEN}
        />
        {pembimbing && (
          <p className="text-[11px] text-slate-500">Anda pembimbing mahasiswa ini, jadi hanya bisa mengusulkan waktu lain.</p>
        )}
        {form.jenis === PINDAH && (
          <PilihSlot
            form={form}
            set={set}
            sesiList={sesiList}
            butuhDuaSesi={jadwal.jenis_sidang === "Sidang TA" || jadwal.jenis_sidang === "SidangTA_Rekognisi"}
          />
        )}
        <label className="block text-xs font-semibold text-slate-700">
          Alasan
          <textarea
            required
            rows={3}
            minLength={10}
            maxLength={500}
            placeholder="Mis. rapat akreditasi mendadak di fakultas"
            value={form.alasan}
            onChange={set("alasan")}
            className={`${inputClass} mt-1.5`}
          />
        </label>
        <p className="text-[11px] text-slate-500">
          Jadwal lama tetap berlaku sampai Admin TA menyetujui. Ruangan dipilih oleh admin.
        </p>
        <Footer
          error={error}
          saving={saving}
          label="Kirim Pengajuan"
          onClose={onClose}
          disabled={form.jenis === PINDAH && form.tanggal !== "" && !hariKerja(form.tanggal)}
        />
      </form>
    </Modal>
  );
}

function usePengajuan(onNotify) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await perubahanJadwalApi.list();
      setRows(Array.isArray(res?.data) ? res.data : []);
      setError("");
    } catch (err) {
      const msg = err?.message || "Gagal memuat pengajuan perubahan jadwal.";
      setError(msg);
      if (onNotify) onNotify(msg);
    } finally {
      setLoading(false);
    }
    // onNotify sengaja tidak menjadi dependensi: identitasnya bisa berubah tiap render induk
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return { rows, loading, error, refresh };
}

function Tabel({ columns, rows, loading, error, emptyText, renderRow, minWidth = "min-w-[980px]" }) {
  const pesan = loading ? "Memuat pengajuan..." : error || (rows.length === 0 ? emptyText : "");
  return (
    <div className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
      <div className="overflow-x-auto">
        <table className={`w-full ${minWidth} text-left text-xs`}>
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

function Usulan({ row }) {
  if (row.jenis === GANTI) {
    return (
      <>
        <span className="block font-semibold text-slate-900">Tidak bisa menguji</span>
        <span className="text-[11px] text-slate-500">
          {row.nama_pengganti ? `Pengganti: ${row.nama_pengganti}` : "Minta penguji pengganti"}
        </span>
      </>
    );
  }
  return (
    <>
      <span className="block font-semibold text-slate-900">
        {slotLabel(row.tanggal_usulan, row.sesi_usulan, row.jam_mulai_usulan, row.jam_selesai_usulan)}
      </span>
      <span className="text-[11px] text-slate-500">{row.ruangan_usulan ? namaRuang(row.ruangan_usulan) : "Ruangan dipilih admin"}</span>
    </>
  );
}

function JadwalPengajuan({ row }) {
  return (
    <>
      <span className="block whitespace-nowrap">{slotLabel(row.tanggal_jadwal, row.sesi_jadwal, row.jam_mulai_jadwal, row.jam_selesai_jadwal)}</span>
      <span className="text-[11px] text-slate-500">{namaRuang(row.ruangan_jadwal)}</span>
    </>
  );
}

function Keputusan({ row }) {
  return (
    <div className="max-w-[200px]">
      <StatusBadge status={row.status} />
      {row.catatan_admin && <p className="mt-1 text-[11px] text-slate-500 [overflow-wrap:anywhere]">{row.catatan_admin}</p>}
    </div>
  );
}

/** Menu "Jadwal TA" dosen: tabel jadwal + pengajuan perubahan miliknya. */
export function DosenJadwalTA({ jadwalList, jadwalLoading, onRefreshJadwal, currentUser, onNotify }) {
  const { rows, loading, error, refresh } = usePengajuan(onNotify);
  const [mengajukan, setMengajukan] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const menunggu = useMemo(
    () => new Set(rows.filter((r) => r.status === "Menunggu").map((r) => r.id_jadwal)),
    [rows]
  );

  const tarik = async (row) => {
    setBusyId(row.id_reschedule);
    try {
      const res = await perubahanJadwalApi.tarik(row.id_reschedule);
      if (onNotify) onNotify(res?.message || "Pengajuan ditarik.");
      await refresh();
    } catch (err) {
      if (onNotify) onNotify(err?.message || "Gagal menarik pengajuan.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <DosenJadwalView
        jadwalList={jadwalList}
        jadwalLoading={jadwalLoading}
        onRefreshJadwal={() => {
          if (onRefreshJadwal) onRefreshJadwal();
          refresh();
        }}
        menungguIds={menunggu}
        onOpenReschedule={setMengajukan}
      />

      <div>
        <h2 className="mb-3 text-base font-bold text-slate-900">Pengajuan Perubahan Saya</h2>
        <Tabel
          columns={["Diajukan", "Mahasiswa", "Jadwal Sekarang", "Usulan", "Alasan", "Status", "Aksi"]}
          rows={rows}
          loading={loading}
          error={error}
          emptyText="Belum ada pengajuan perubahan jadwal."
          renderRow={(row) => (
            <tr key={row.id_reschedule} className="hover:bg-slate-50/60">
              <td className={`${td} whitespace-nowrap`}>{row.tanggal_pengajuan}</td>
              <td className={td}>
                <span className="block font-semibold text-slate-900">{row.nama_mahasiswa}</span>
                <span className="text-[11px] text-slate-500">{row.jenis_sidang}</span>
              </td>
              <td className={td}><JadwalPengajuan row={row} /></td>
              <td className={td}><Usulan row={row} /></td>
              <td className={`${td} max-w-[220px] [overflow-wrap:anywhere]`}>{row.alasan}</td>
              <td className={td}><Keputusan row={row} /></td>
              <td className={td}>
                {row.status === "Menunggu" ? (
                  <button type="button" disabled={busyId === row.id_reschedule} className={btnNetral} onClick={() => tarik(row)}>
                    <Undo2 size={12} /> Tarik
                  </button>
                ) : (
                  <span className="text-slate-400">-</span>
                )}
              </td>
            </tr>
          )}
        />
      </div>

      {mengajukan && (
        <AjukanModal
          jadwal={mengajukan}
          nipSaya={currentUser?.nip}
          onNotify={onNotify}
          onClose={() => setMengajukan(null)}
          onSaved={() => {
            setMengajukan(null);
            refresh();
          }}
        />
      )}
    </div>
  );
}

/* ====================================================================
   ADMIN: setujui / tolak pengajuan, ubah atau batalkan jadwal langsung
   ==================================================================== */

const LABEL_ADMIN = {
  [PINDAH]: ["Pindah jadwal", "Tanggal, sesi, atau ruangan"],
  [GANTI]: ["Ganti penguji", "Dosen penguji berhalangan"],
};

/** Jadwal dari daftar jadwal; bila belum termuat, disusun dari data pengajuan. */
export function jadwalDariPengajuan(row, jadwalList = []) {
  return (
    jadwalList.find((j) => j.id_jadwal === row.id_jadwal) || {
      id_jadwal: row.id_jadwal,
      nim: row.nim,
      nama_mahasiswa: row.nama_mahasiswa,
      jenis_sidang: row.jenis_sidang,
      tanggal: row.tanggal_jadwal,
      id_sesi: row.id_sesi_jadwal,
      nama_sesi: row.sesi_jadwal,
      jam_mulai: row.jam_mulai_jadwal,
      jam_selesai: row.jam_selesai_jadwal,
      id_ruangan: row.id_ruangan_jadwal,
      nama_ruangan: row.ruangan_jadwal,
      penguji_list: [],
    }
  );
}

/**
 * Form admin untuk mengubah jadwal. Dengan `pengajuan`: menyetujui pengajuan dosen
 * (jenis mengikuti pengajuan, usulan bisa disesuaikan). Tanpa `pengajuan`: perubahan langsung.
 */
export function UbahJadwalModal({ jadwal, pengajuan = null, dosenList = [], onClose, onSaved, onNotify }) {
  const { sesiList } = useSesiList();
  const [ruanganList, setRuanganList] = useState([]);
  const pengujiList = (jadwal.penguji_list || []).filter((p) => p.peran !== "Pembimbing");
  const [form, setForm] = useState({
    jenis: pengajuan?.jenis || PINDAH,
    tanggal: pengajuan?.tanggal_usulan || "",
    id_sesi: String(pengajuan?.id_sesi_usulan || jadwal.id_sesi || ""),
    id_ruangan: String(jadwal.id_ruangan || ""),
    nip_lama: pengajuan?.nip || pengujiList[0]?.nip || "",
    nip_pengganti: "",
    teks: "",
  });
  const [hasilCek, setHasilCek] = useState(null);
  const [mengecek, setMengecek] = useState(false);
  const { saving, error, simpan } = useSimpan({ onSaved, onNotify });

  useEffect(() => {
    perubahanJadwalApi.ruangan().then(setRuanganList).catch(() => setRuanganList([]));
  }, []);

  const set = (key) => (e) => {
    setHasilCek(null);
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  };
  const dosenDiJadwal = new Set((jadwal.penguji_list || []).map((p) => p.nip));
  const kandidat = dosenList.filter((d) => !dosenDiJadwal.has(d.nip) && d.nip !== form.nip_lama);
  const namaLama = pengajuan?.nama_pengaju || pengujiList.find((p) => p.nip === form.nip_lama)?.nama;

  const dataPerubahan = () =>
    form.jenis === PINDAH
      ? { jenis: PINDAH, tanggal: form.tanggal, id_sesi: Number(form.id_sesi), id_ruangan: Number(form.id_ruangan) }
      : { jenis: GANTI, nip_lama: form.nip_lama, nip_pengganti: form.nip_pengganti };
  const lengkap =
    form.jenis === PINDAH ? form.tanggal && form.id_sesi && form.id_ruangan && hariKerja(form.tanggal) : form.nip_lama && form.nip_pengganti;

  const cekBentrok = async () => {
    setMengecek(true);
    try {
      const res = await perubahanJadwalApi.cek(jadwal.id_jadwal, dataPerubahan());
      setHasilCek(res?.data || null);
    } catch (err) {
      setHasilCek({ bentrok: [err?.message || "Gagal memeriksa bentrok."], peringatan: [] });
    } finally {
      setMengecek(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const { jenis, ...isi } = dataPerubahan();
    simpan(() =>
      pengajuan
        ? perubahanJadwalApi.setujui(pengajuan.id_reschedule, {
            ...(jenis === PINDAH ? { tanggal: isi.tanggal, id_sesi: isi.id_sesi, id_ruangan: isi.id_ruangan } : { nip_pengganti: isi.nip_pengganti }),
            ...(form.teks.trim() ? { catatan: form.teks.trim() } : {}),
          })
        : perubahanJadwalApi.ubah(jadwal.id_jadwal, { jenis, ...isi, alasan: form.teks })
    );
  };

  return (
    <Modal
      wide
      title={pengajuan ? "Setujui Pengajuan" : "Ubah Jadwal Sidang"}
      subtitle={`${jadwal.jenis_sidang} ${jadwal.nama_mahasiswa} (${jadwal.nim})`}
      onClose={onClose}
    >
      <form onSubmit={submit} className="space-y-4">
        <JadwalSekarang jadwal={jadwal} />
        {pengajuan ? (
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
            <p className="font-semibold">
              {pengajuan.nama_pengaju}: {pengajuan.jenis === PINDAH ? "minta pindah jadwal" : "tidak bisa menguji"}
            </p>
            <p className="mt-0.5 [overflow-wrap:anywhere]">Alasan: {pengajuan.alasan}</p>
          </div>
        ) : (
          <PilihJenis
            value={form.jenis}
            onChange={(jenis) => {
              setHasilCek(null);
              setForm((prev) => ({ ...prev, jenis }));
            }}
            labels={LABEL_ADMIN}
          />
        )}

        {form.jenis === PINDAH ? (
          <PilihSlot
            form={form}
            set={set}
            sesiList={sesiList}
            ruanganList={ruanganList}
            butuhDuaSesi={jadwal.jenis_sidang === "Sidang TA" || jadwal.jenis_sidang === "SidangTA_Rekognisi"}
          />
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-slate-700">
              Penguji yang diganti
              {pengajuan ? (
                <input disabled value={namaLama || pengajuan.nip} className={`${inputClass} mt-1.5`} />
              ) : (
                <select required value={form.nip_lama} onChange={set("nip_lama")} className={`${inputClass} mt-1.5`}>
                  {pengujiList.length === 0 && <option value="">Tidak ada penguji</option>}
                  {pengujiList.map((p) => (
                    <option key={p.nip} value={p.nip}>
                      {p.nama}
                    </option>
                  ))}
                </select>
              )}
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Dosen pengganti
              <select required value={form.nip_pengganti} onChange={set("nip_pengganti")} className={`${inputClass} mt-1.5`}>
                <option value="">Pilih dosen</option>
                {kandidat.map((d) => (
                  <option key={d.nip} value={d.nip}>
                    {d.nama}
                    {d.kepakaran ? ` (${d.kepakaran})` : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        <label className="block text-xs font-semibold text-slate-700">
          {pengajuan ? "Catatan untuk dosen (opsional)" : "Alasan perubahan"}
          <textarea
            required={!pengajuan}
            minLength={pengajuan ? undefined : 5}
            maxLength={500}
            rows={2}
            value={form.teks}
            onChange={(e) => setForm((prev) => ({ ...prev, teks: e.target.value }))}
            className={`${inputClass} mt-1.5`}
          />
        </label>

        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] text-slate-500">Bentrok ruangan, dosen, dan mahasiswa dicek ulang saat disimpan.</p>
          <button type="button" disabled={!lengkap || mengecek} onClick={cekBentrok} className={btnNetral}>
            {mengecek ? "Memeriksa..." : "Cek bentrok"}
          </button>
        </div>
        <HasilCek hasil={hasilCek} />
        <p className="text-[11px] text-slate-500">
          Mahasiswa dan semua dosen pada jadwal ini menerima pesan pemberitahuan.
        </p>
        <Footer
          error={error}
          saving={saving}
          label={pengajuan ? "Setujui & Ubah Jadwal" : "Simpan Perubahan"}
          onClose={onClose}
          disabled={!lengkap || Boolean(hasilCek?.bentrok.length)}
        />
      </form>
    </Modal>
  );
}

export function BatalkanJadwalModal({ jadwal, onClose, onSaved, onNotify }) {
  const [alasan, setAlasan] = useState("");
  const { saving, error, simpan } = useSimpan({ onSaved, onNotify });
  return (
    <Modal title="Batalkan Jadwal Sidang" subtitle={`${jadwal.jenis_sidang} ${jadwal.nama_mahasiswa} (${jadwal.nim})`} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          simpan(() => perubahanJadwalApi.batal(jadwal.id_jadwal, { alasan }));
        }}
        className="space-y-4"
      >
        <JadwalSekarang jadwal={jadwal} />
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          Jadwal dan susunan dosennya dihapus. Mahasiswa tetap terdaftar dan bisa dijadwalkan ulang lewat Generate Jadwal.
          Salinan jadwal ini disimpan di Riwayat Audit Log.
        </p>
        <label className="block text-xs font-semibold text-slate-700">
          Alasan pembatalan
          <textarea required minLength={5} maxLength={500} rows={3} value={alasan} onChange={(e) => setAlasan(e.target.value)} className={`${inputClass} mt-1.5`} />
        </label>
        <Footer error={error} saving={saving} label="Batalkan Jadwal" onClose={onClose} danger />
      </form>
    </Modal>
  );
}

function TolakModal({ pengajuan, onClose, onSaved, onNotify }) {
  const [catatan, setCatatan] = useState("");
  const { saving, error, simpan } = useSimpan({ onSaved, onNotify });
  return (
    <Modal title="Tolak Pengajuan" subtitle={`${pengajuan.nama_pengaju} - ${pengajuan.jenis_sidang} ${pengajuan.nama_mahasiswa}`} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          simpan(() => perubahanJadwalApi.tolak(pengajuan.id_reschedule, { catatan }));
        }}
        className="space-y-4"
      >
        <p className="text-xs text-slate-600">Jadwal tetap seperti semula. Dosen pengaju menerima pesan berisi alasan penolakan.</p>
        <label className="block text-xs font-semibold text-slate-700">
          Alasan penolakan
          <textarea required minLength={5} maxLength={500} rows={3} value={catatan} onChange={(e) => setCatatan(e.target.value)} className={`${inputClass} mt-1.5`} />
        </label>
        <Footer error={error} saving={saving} label="Tolak Pengajuan" onClose={onClose} danger />
      </form>
    </Modal>
  );
}

/** Menu admin "Perubahan Jadwal": pengajuan dari dosen. */
export function AdminPerubahanJadwalView({ jadwalList = [], dosenList = [], onNotify, onJadwalChanged }) {
  const { rows, loading, error, refresh } = usePengajuan(onNotify);
  const [filter, setFilter] = useState("Menunggu");
  const [menyetujui, setMenyetujui] = useState(null);
  const [menolak, setMenolak] = useState(null);
  const jumlahMenunggu = rows.filter((r) => r.status === "Menunggu").length;
  const tampil = filter === "Menunggu" ? rows.filter((r) => r.status === "Menunggu") : rows;

  const selesai = (setter, jadwalBerubah) => () => {
    setter(null);
    refresh();
    if (jadwalBerubah && onJadwalChanged) onJadwalChanged();
  };

  return (
    <div className="space-y-6">
      <div className="card-shadow flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white px-8 py-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Perubahan Jadwal</h1>
          <p className="mt-1 text-xs text-slate-500">
            Pengajuan dosen yang berhalangan atau minta pindah jadwal. Jadwal baru berubah setelah disetujui.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {["Menunggu", "Semua"].map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                filter === f ? "border-transparent brand-gradient text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {f === "Menunggu" ? `Menunggu (${jumlahMenunggu})` : "Semua"}
            </button>
          ))}
          <button
            type="button"
            onClick={refresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <RefreshCw size={14} />
            <span>Segarkan</span>
          </button>
        </div>
      </div>

      <Tabel
        columns={["Diajukan", "Dosen", "Mahasiswa", "Jadwal Sekarang", "Usulan", "Alasan", "Status", "Aksi"]}
        rows={tampil}
        loading={loading}
        error={error}
        minWidth="min-w-[1100px]"
        emptyText={filter === "Menunggu" ? "Tidak ada pengajuan yang menunggu keputusan." : "Belum ada pengajuan perubahan jadwal."}
        renderRow={(row) => (
          <tr key={row.id_reschedule} className="hover:bg-slate-50/60">
            <td className={`${td} whitespace-nowrap`}>{row.tanggal_pengajuan}</td>
            <td className={`${td} font-semibold text-slate-900`}>{row.nama_pengaju}</td>
            <td className={td}>
              <span className="block font-semibold text-slate-900">{row.nama_mahasiswa}</span>
              <span className="text-[11px] text-slate-500">
                {row.jenis_sidang} · {row.nim}
              </span>
            </td>
            <td className={td}><JadwalPengajuan row={row} /></td>
            <td className={td}><Usulan row={row} /></td>
            <td className={`${td} max-w-[220px] [overflow-wrap:anywhere]`}>{row.alasan}</td>
            <td className={td}>
              <Keputusan row={row} />
              {row.nama_admin && <p className="mt-1 text-[11px] text-slate-400">oleh {row.nama_admin}</p>}
            </td>
            <td className={td}>
              {row.status === "Menunggu" ? (
                <div className="flex gap-1.5">
                  <button type="button" className={btnUtama} onClick={() => setMenyetujui(row)}>
                    <Check size={12} /> Setujui
                  </button>
                  <button type="button" className={btnNetral} onClick={() => setMenolak(row)}>
                    <X size={12} /> Tolak
                  </button>
                </div>
              ) : (
                <span className="text-slate-400">-</span>
              )}
            </td>
          </tr>
        )}
      />

      {menyetujui && (
        <UbahJadwalModal
          jadwal={jadwalDariPengajuan(menyetujui, jadwalList)}
          pengajuan={menyetujui}
          dosenList={dosenList}
          onNotify={onNotify}
          onClose={() => setMenyetujui(null)}
          onSaved={selesai(setMenyetujui, true)}
        />
      )}
      {menolak && (
        <TolakModal pengajuan={menolak} onNotify={onNotify} onClose={() => setMenolak(null)} onSaved={selesai(setMenolak, false)} />
      )}
    </div>
  );
}


/**
 * Konfirmasi "Hapus Hasil Generate" satu jenis sidang. Jadwal hanya diarsipkan:
 * hilang dari tampilan admin, dosen, dan mahasiswa, tetapi tetap tersimpan di database.
 */
export function HapusHasilGenerateModal({ jenisSidang, title, rows = [], onClose, onSaved, onNotify }) {
  const { saving, error, simpan } = useSimpan({ onSaved, onNotify });
  // Semua jadwal ikut dihapus dari tampilan, termasuk yang sudah dinilai/diputuskan
  const terkunci = rows.filter((r) => r.terkunci).length;
  const dihapus = rows.length;
  return (
    <Modal title="Hapus Hasil Generate" subtitle={`Jadwal ${title}`} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          simpan(() => authApi.arsipkanJadwal(jenisSidang));
        }}
        className="space-y-4"
      >
        <p className="text-sm text-slate-700">
          <span className="font-bold text-slate-900">{dihapus} jadwal {title}</span> akan dihapus dari tampilan
          admin, dosen, dan mahasiswa.
        </p>
        <ul className="list-disc space-y-1 rounded-xl border border-amber-200 bg-amber-50 py-2.5 pl-8 pr-3.5 text-xs text-amber-900">
          <li>Data tidak dihapus dari database, hanya disimpan sebagai arsip.</li>
          <li>Mahasiswa, dosen, dan ruangannya bisa dijadwalkan lagi lewat Generate Jadwal.</li>
          <li>Pengajuan perubahan jadwal yang masih menunggu ikut ditutup.</li>
          {terkunci > 0 && (
            <li>
              Termasuk {terkunci} jadwal yang sudah dinilai atau diputuskan kelulusannya. Nilai dan status kelulusannya
              tidak berubah, tetapi dosen pengujinya tidak lagi tampil di rekap nilai.
            </li>
          )}
        </ul>
        <Footer error={error} saving={saving} label="Hapus dari Tampilan" onClose={onClose} danger disabled={dihapus === 0} />
      </form>
    </Modal>
  );
}
