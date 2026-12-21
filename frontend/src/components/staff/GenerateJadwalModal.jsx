import { useMemo, useState } from "react";
import { authApi } from "../../api/auth.js";

/**
 * Jendela "Generate Jadwal" (Admin TA).
 *
 * 1. Preview: backend menyusun jadwal Sempro, Sidang TA, dan SidangTA_Rekognisi sekaligus dari tanggal mulai
 *    (Semhas tidak dijadwalkan). Preview bisa diulang; setiap kali disusun ulang dari data terbaru.
 * 2. Generate & Simpan ke DB: jadwal hasil Preview yang sedang tampil dikirim ke backend,
 *    diperiksa ulang, lalu disimpan.
 */

const inputClass =
  "w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-sky-500/10";

const JENIS = ["Sempro", "Sidang TA", "SidangTA_Rekognisi"];
const LABEL_JENIS = { Sempro: "Sempro", "Sidang TA": "Sidang Akhir", SidangTA_Rekognisi: "Sidang Akhir Rekognisi" };
const SUSUNAN = {
  Sempro: "1 pembimbing + 2 penguji (1 jam / 1 sesi)",
  "Sidang TA": "2 pembimbing + 2 penguji (2 jam / 2 sesi)",
  SidangTA_Rekognisi: "2 pembimbing + 2 penguji (2 jam / 2 sesi)",
};
const SYARAT = {
  Sempro: "berkas Sempro approve, berkas Semhas & Sidang Akhir belum diunggah, belum lulus tahap mana pun",
  "Sidang TA": "berkas Sempro, Semhas & Sidang TA approve, belum daftar jalur Rekognisi, sudah lulus Sempro & Semhas",
  SidangTA_Rekognisi: "berkas Sempro, Semhas & SidangTA_Rekognisi approve, belum daftar Sidang TA reguler, sudah lulus Sempro & Semhas",
};

const hariIniWib = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

/** Hari kerja (Senin-Jumat) terdekat mulai besok (WIB), YYYY-MM-DD. */
function hariKerjaBerikutnya() {
  const d = new Date(Date.now() + 7 * 3600000);
  do {
    d.setUTCDate(d.getUTCDate() + 1);
  } while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
  return d.toISOString().slice(0, 10);
}

const namaHari = (tgl) =>
  new Date(`${tgl}T00:00:00Z`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default function GenerateJadwalModal({ open, onClose, onNotify, onTersimpan, sesiList = [] }) {
  const [tanggalMulai, setTanggalMulai] = useState(hariKerjaBerikutnya);
  const [proses, setProses] = useState(null); // "preview" | "simpan" | null
  const [preview, setPreview] = useState(null);
  const [hasilSimpan, setHasilSimpan] = useState(null);
  const [tab, setTab] = useState("Semua");
  const [error, setError] = useState("");

  const tanggalInvalid = !tanggalMulai || tanggalMulai < hariIniWib();
  const akhirPekan = tanggalMulai && [0, 6].includes(new Date(`${tanggalMulai}T00:00:00Z`).getUTCDay());
  const rows = useMemo(
    () => (preview?.jadwal || []).filter((j) => tab === "Semua" || j.jenis_sidang === tab),
    [preview, tab]
  );

  if (!open) return null;

  const jalankanPreview = async () => {
    setProses("preview");
    setError("");
    setHasilSimpan(null);
    try {
      const res = await authApi.generateJadwal({ tanggalMulai });
      setPreview(res?.data || null);
      setTab("Semua");
      if (onNotify) onNotify(res?.message || "Preview selesai.");
    } catch (err) {
      setPreview(null);
      setError(err?.message || "Gagal membuat preview jadwal.");
    } finally {
      setProses(null);
    }
  };

  const simpan = async () => {
    if (!preview?.jadwal?.length) return;
    setProses("simpan");
    setError("");
    try {
      // Yang dikirim = jadwal hasil Preview yang sedang tampil
      const res = await authApi.simpanJadwalGenerate(
        preview.jadwal.map((j) => ({
          nim: j.nim,
          jenis_sidang: j.jenis_sidang,
          tanggal: j.tanggal,
          id_sesi: j.id_sesi,
          id_sesi_selesai: j.id_sesi_selesai,
          id_ruangan: j.id_ruangan,
          dosen: j.dosen,
        }))
      );
      setHasilSimpan(res?.data || null);
      if (onNotify) onNotify(res?.message || "Jadwal disimpan.");
      if (onTersimpan) onTersimpan();
    } catch (err) {
      setError(err?.message || "Gagal menyimpan jadwal.");
    } finally {
      setProses(null);
    }
  };

  const tutup = () => {
    if (proses) return;
    setPreview(null);
    setHasilSimpan(null);
    setError("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <h3 className="mb-1 text-base font-bold text-slate-900">Generate Jadwal</h3>
        <p className="mb-4 text-xs text-slate-500">
          Menyusun jadwal <b>Sempro, Sidang Akhir, dan Sidang Akhir Rekognisi</b> sekaligus (Semhas tidak
          dijadwalkan). Sidang Akhir dan Rekognisi berdurasi 2 jam (2 sesi berurutan). Penguji dipilih dari kepakaran
          yang sama dengan topik (bila tidak ada yang kosong, bobot tertinggi berikutnya). Dosen yang berhalangan dan
          ruangan yang sedang dipakai dilewati.
        </p>

        <div className="mb-4 grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600 sm:grid-cols-3">
          {JENIS.map((j) => (
            <div key={j}>
              <p className="font-bold text-slate-800">{LABEL_JENIS[j]}</p>
              <p>{SUSUNAN[j]}</p>
              <p className="mt-0.5 text-slate-500">Syarat: {SYARAT[j]}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-slate-700">
            Tanggal Mulai
            <input
              type="date"
              min={hariIniWib()}
              value={tanggalMulai}
              onChange={(e) => {
                setTanggalMulai(e.target.value);
                // Preview lama tidak berlaku untuk tanggal lain
                setPreview(null);
                setHasilSimpan(null);
              }}
              className={`${inputClass} mt-1`}
              required
            />
            {tanggalInvalid && <span className="mt-1 block text-[11px] text-rose-600">Tanggal mulai tidak boleh sudah lewat.</span>}
            {akhirPekan && <span className="mt-1 block text-[11px] text-amber-600">Hari libur; penjadwalan dimulai hari kerja berikutnya.</span>}
          </label>
          <div className="text-xs font-semibold text-slate-700">
            Sesi per Hari
            <div className="mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-normal text-slate-600">
              <span className="font-semibold text-slate-800">{sesiList.length} sesi</span>
              {sesiList.length > 0 && ` · ${sesiList[0].jam_mulai}–${sesiList[sesiList.length - 1].jam_selesai} WIB`}
            </div>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          Sabtu dan Minggu tidak dijadwalkan. Sistem mencari slot mulai tanggal ini sampai semua mahasiswa terjadwal,
          paling jauh 20 hari kerja.
        </p>

        {error && (
          <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-600">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button type="button" disabled={Boolean(proses)} onClick={tutup} className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100">
            Tutup
          </button>
          <button
            type="button"
            disabled={Boolean(proses) || tanggalInvalid}
            onClick={jalankanPreview}
            className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100 disabled:opacity-50"
          >
            {proses === "preview" ? "Menyusun..." : preview ? "Preview Ulang" : "Preview"}
          </button>
          <button
            type="button"
            disabled={Boolean(proses) || !preview?.jadwal?.length || Boolean(hasilSimpan)}
            title={!preview ? "Jalankan Preview dulu" : undefined}
            onClick={simpan}
            className="rounded-xl brand-gradient px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-sky-600 disabled:opacity-50"
          >
            {proses === "simpan" ? "Menyimpan..." : "Generate & Simpan ke DB"}
          </button>
        </div>
        {!preview && !proses && (
          <p className="mt-2 text-right text-[11px] text-slate-500">Jalankan Preview dulu; yang disimpan adalah jadwal hasil Preview.</p>
        )}

        {hasilSimpan && (
          <div className="mt-5 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
            <p className="font-bold">
              {hasilSimpan.total_disimpan} jadwal tersimpan ke database
              {" ("}
              {JENIS.map((j) => `${LABEL_JENIS[j]} ${hasilSimpan.per_jenis?.[j] || 0}`).join(", ")}
              {")"}
            </p>
            {hasilSimpan.ditolak?.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900">
                <p className="mb-1 font-bold">Tidak disimpan ({hasilSimpan.ditolak.length}), data berubah sejak Preview:</p>
                <ul className="space-y-0.5">
                  {hasilSimpan.ditolak.map((d) => (
                    <li key={`${d.nim}-${d.alasan}`}>
                      <span className="font-mono font-semibold">{d.nim}</span> ({d.nama}): {d.alasan}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {preview && (
          <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                {hasilSimpan ? "Tersimpan ke Database" : "Preview (Belum Disimpan)"}
              </span>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">Terjadwal: {preview.total_dijadwalkan}</span>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">Gagal: {preview.total_gagal}</span>
              {preview.tanggal_terakhir && (
                <span className="rounded-full bg-sky-50 px-3 py-1 text-sky-800">Sampai {namaHari(preview.tanggal_terakhir)}</span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {["Semua", ...JENIS].map((j) => (
                <button
                  key={j}
                  type="button"
                  onClick={() => setTab(j)}
                  className={`rounded-lg border px-3 py-1.5 text-[11px] font-semibold ${
                    tab === j ? "border-transparent brand-gradient text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {j === "Semua" ? `Semua (${preview.total_dijadwalkan})` : `${LABEL_JENIS[j]} (${preview.per_jenis?.[j] || 0})`}
                </button>
              ))}
            </div>

            {rows.length > 0 ? (
              <div className="max-h-64 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 bg-slate-50 font-bold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Tanggal / Sesi</th>
                      <th className="px-3 py-2">Mahasiswa</th>
                      <th className="px-3 py-2">Jenis / Ruangan</th>
                      <th className="px-3 py-2">Dosen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {rows.map((j) => (
                      <tr key={`${j.nim}-${j.jenis_sidang}`}>
                        <td className="whitespace-nowrap px-3 py-2">
                          <div className="font-semibold">{namaHari(j.tanggal)}</div>
                          <div className="text-slate-500">
                            {j.nama_sesi} ({String(j.jam_mulai).slice(0, 5)}–{String(j.jam_selesai).slice(0, 5)})
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold">{j.nama}</div>
                          <div className="font-mono text-slate-500">
                            {j.nim} · {j.kepakaran}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold">{LABEL_JENIS[j.jenis_sidang] || j.jenis_sidang}</div>
                          <div className="text-slate-500">{j.nama_ruangan}</div>
                        </td>
                        <td className="px-3 py-2">
                          <div>Pembimbing: {(j.pembimbing_detail || []).map((p) => p.nama).join(", ") || j.pembimbing.join(", ")}</div>
                          <div>Penguji: {j.penguji_kepakaran.map((p) => `${p.nama} (bobot ${p.bobot})`).join(", ")}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center text-xs text-slate-500">
                Tidak ada jadwal {tab === "Semua" ? "" : LABEL_JENIS[tab]} pada preview ini.
              </p>
            )}

            {preview.catatan?.length > 0 && (
              <div
                className={`rounded-xl border p-3 text-[11px] ${
                  preview.total_gagal > 0 ? "border-red-200 bg-red-50 text-red-800" : "border-slate-200 bg-slate-50 text-slate-600"
                }`}
              >
                <div className="mb-1 font-bold">{preview.total_gagal > 0 ? "Data yang perlu dilengkapi:" : "Catatan:"}</div>
                <ul className="list-disc space-y-0.5 pl-4">
                  {preview.catatan.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            )}

            {preview.gagal?.length > 0 && (
              <div className="max-h-40 overflow-auto rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-[11px] text-amber-900">
                <div className="mb-1.5 font-bold">Mahasiswa gagal dijadwalkan:</div>
                <ul className="space-y-1">
                  {preview.gagal.map((g) => (
                    <li key={`${g.nim}-${g.alasan}`}>
                      <span className="font-mono font-semibold">{g.nim}</span> ({g.nama}): {g.alasan}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
