import { DeadlineInfo, HasilInfo, StatusJadwalBadge, formatHari } from "../RekognisiShared.jsx";

/** Jadwal penilaian rekognisi milik mahasiswa: dosen penilai, rentang hari, dan deadline. */
export default function JadwalRekognisiMahasiswa({ rows, loading, error }) {
  const pesan = loading ? "Memuat jadwal penilaian..." : error || (rows.length === 0 ? "Belum ada dokumen rekognisi yang diunggah." : "");

  return (
    <section className="card-shadow overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
      <div className="border-b border-slate-100 px-6 py-4">
        <h2 className="text-base font-bold text-slate-900">Jadwal Penilaian Rekognisi</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Dosen penilai dan deadline ditentukan Admin Divisi TA. Hasil tampil setelah ada keputusan akhir.
        </p>
      </div>
      {pesan ? (
        <p className={`px-6 py-8 text-center text-xs ${error && !loading ? "text-red-600" : "text-slate-400"}`}>{pesan}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((row) => (
            <li key={row.id_rekognisi} className="grid gap-4 px-6 py-4 text-xs text-slate-700 sm:grid-cols-2 xl:grid-cols-6">
              <div className="xl:col-span-2">
                <p className="mb-1.5 font-semibold text-slate-900 [overflow-wrap:anywhere]">{row.nama_file}</p>
                <StatusJadwalBadge status={row.status_jadwal} />
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Dosen Penilai</p>
                <p className="font-semibold text-slate-900">{row.nama_dosen || "Belum ditentukan"}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Mulai</p>
                <p className="font-semibold text-slate-900">{formatHari(row.tanggal_mulai)}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Deadline</p>
                <DeadlineInfo row={row} />
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Hasil</p>
                <HasilInfo row={row} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
