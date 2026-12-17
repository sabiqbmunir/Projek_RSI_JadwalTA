import { useState, useEffect, useCallback } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  Info,
  RefreshCw,
  User,
  X,
} from 'lucide-react';
import { triggerGoogleSheetSync, getStatusSync } from '../../api/sync';

const DEFAULT_GOOGLE_SHEET_URL =
  import.meta.env.VITE_GOOGLE_SHEET_URL ||
  'https://docs.google.com/spreadsheets/d/1JEyZgtZVGgUaonEHGRR4MjQqnP0f9r5T-ogzdz76w4w/edit';

function formatDate(dateStr) {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return `${d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })} WIB`;
  } catch {
    return dateStr;
  }
}

function formatActor(userEmail) {
  if (!userEmail) return '-';
  if (userEmail === 'system-cron') return 'Sistem Otomatis (Terjadwal)';
  if (userEmail === 'system') return 'Sistem';
  return userEmail;
}

function extractRoomLabel(item) {
  if (typeof item === 'string') return item;
  return item?.nama || item?.nama_ruangan || '';
}

export default function GoogleSheetSyncPanel({ onNotify }) {
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [createRooms, setCreateRooms] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [message, setMessage] = useState(null);
  const [lastSync, setLastSync] = useState(null);

  const fetchLastSync = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getStatusSync();
      if (res?.data) {
        setLastSync(res.data);
      }
    } catch (err) {
      console.error('Gagal mengambil status pembaruan ruangan:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLastSync();
  }, [fetchLastSync]);

  const handleConfirmSync = async () => {
    setConfirmOpen(false);
    setSyncing(true);
    setMessage(null);

    try {
      const res = await triggerGoogleSheetSync(createRooms);
      const result = res?.data || res;

      if (res?.status === 'success' || result?.success) {
        const dimasukkan = result?.dimasukkan ?? 0;
        const ruangBaruList = Array.isArray(result?.ruangBaru)
          ? result.ruangBaru.map(extractRoomLabel).filter(Boolean)
          : [];
        const ruangTidakCocokList = Array.isArray(result?.ruangTidakCocok)
          ? result.ruangTidakCocok.map(extractRoomLabel).filter(Boolean)
          : [];

        const peringatan = Array.isArray(result?.peringatan) ? result.peringatan : [];
        const friendlyText =
          `Berhasil mengimpor ${dimasukkan} pemakaian ruangan (jadwal kuliah) dari Google Sheets.`
          + (peringatan.length ? ` Perhatian: ${peringatan.join(' ')}` : '');

        setMessage({
          type: peringatan.length ? 'warning' : 'success',
          text: friendlyText,
          details: {
            dimasukkan,
            ruangBaruList,
            ruangTidakCocokList,
          },
        });

        if (onNotify) {
          onNotify(friendlyText);
        }

        setTimeout(fetchLastSync, 400);
      } else {
        const errMsg = res?.message || 'Pembaruan jadwal ruangan gagal diproses.';
        setMessage({ type: 'error', text: errMsg });
      }
    } catch (err) {
      const errMsg = err?.message || 'Terjadi kendala saat mengambil data dari Google Sheets.';
      setMessage({ type: 'error', text: errMsg });
    } finally {
      setSyncing(false);
    }
  };

  const detail = lastSync?.detail || null;
  const isSuccess = lastSync?.status === 'success';
  const isError = lastSync?.status === 'error';

  const summaryCards = detail && !isError
    ? [
        {
          label: 'Pemakaian Terbaca',
          value: detail.total_slot ?? 0,
          unit: 'jadwal kuliah',
          helper: 'Sel berisi di Google Sheets',
          icon: CalendarCheck2,
          tone: 'bg-sky-50 text-sky-600 border-sky-100',
        },
        {
          label: 'Berhasil Tersimpan',
          value: detail.dimasukkan ?? 0,
          unit: 'pemakaian',
          helper: 'Jam ini tidak dipakai untuk sidang',
          icon: CheckCircle2,
          tone: 'bg-emerald-50 text-emerald-600 border-emerald-100',
        },
        {
          label: 'Ruangan Belum Cocok',
          value: detail.ruang_tidak_cocok ?? 0,
          unit: 'ruangan',
          helper:
            (detail.ruang_tidak_cocok ?? 0) === 0
              ? 'Semua nama ruangan cocok'
              : 'Aktifkan opsi ruangan baru',
          icon: AlertTriangle,
          tone:
            (detail.ruang_tidak_cocok ?? 0) > 0
              ? 'bg-amber-50 text-amber-600 border-amber-100'
              : 'bg-slate-50 text-slate-500 border-slate-200/80',
        },
        {
          label: 'Ruangan Baru Ditambah',
          value: detail.ruang_baru ?? 0,
          unit: 'ruangan',
          helper: 'Terdaftar otomatis oleh sistem',
          icon: Building2,
          tone: 'bg-indigo-50 text-indigo-600 border-indigo-100',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Header Card (selaras dengan SectionHeader di seluruh panel Admin) */}
      <div className="card-shadow flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white px-8 py-5 shadow-xs lg:flex-row lg:items-center">
        <div className="flex items-start gap-4">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-sky-100 bg-sky-50 text-sky-600">
            <Building2 size={24} strokeWidth={1.8} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Jadwal Ketersediaan Ruangan
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Ruangan dianggap kosong kecuali ada pemakaian. Impor jadwal kuliah dari Google Sheets, atau tambahkan pemakaian manual di bawah.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={DEFAULT_GOOGLE_SHEET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
          >
            <FileSpreadsheet size={15} className="text-emerald-600" />
            <span>Buka Google Sheets</span>
            <ExternalLink size={13} className="text-slate-400" />
          </a>

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            disabled={syncing}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-colors ${
              syncing
                ? 'cursor-not-allowed bg-slate-300 text-slate-500'
                : 'btn-primary-shadow brand-gradient hover:bg-sky-600'
            }`}
          >
            <RefreshCw size={15} className={syncing ? 'animate-spin' : ''} />
            <span>{syncing ? 'Sedang Memperbarui...' : 'Perbarui dari Sheets'}</span>
          </button>
        </div>
      </div>

      {/* Alur Kerja 3 Langkah & Pengaturan Sederhana */}
      <div className="card-shadow rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="mb-4 flex items-center gap-2">
          <Info size={16} className="text-sky-600" />
          <h2 className="text-sm font-bold text-slate-800">
            Cara Mengubah &amp; Memperbarui Jadwal Ruangan
          </h2>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
            <div className="mb-2 flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
                <FileSpreadsheet size={15} />
              </span>
              <span className="text-xs font-bold text-slate-800">1. Edit di Google Sheets</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Biarkan sel <strong>kosong</strong> untuk jam ruangan yang tersedia, dan isi teks (misal nama mata kuliah) untuk jam yang sudah terpakai. Pastikan setiap baris jam punya <strong>nomor sesi</strong> di kolom Sesi, termasuk blok Senin dan Selasa.
            </p>
          </div>

          <div className="hidden items-center justify-center text-slate-300 md:flex">
            <ArrowRight size={18} />
          </div>

          <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-4">
            <div className="mb-2 flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-sky-100 text-sky-700">
                <RefreshCw size={15} />
              </span>
              <span className="text-xs font-bold text-slate-800">2. Klik Perbarui</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Setelah selesai mengedit, kembali ke halaman ini lalu klik tombol <strong>Perbarui dari Sheets</strong> di pojok kanan atas.
            </p>
          </div>

          <div className="hidden items-center justify-center text-slate-300 md:flex">
            <ArrowRight size={18} />
          </div>

          <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
            <div className="mb-2 flex items-center gap-2.5">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-indigo-100 text-indigo-700">
                <CalendarCheck2 size={15} />
              </span>
              <span className="text-xs font-bold text-slate-800">3. Siap Dijadwalkan</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Jadwal ruangan terbaru langsung tersimpan dan siap digunakan pada menu <strong>Jadwal TA</strong>.
            </p>
          </div>
        </div>

        {/* Toggle Opsi Ruangan Baru */}
        <div className="mt-5 flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3.5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold text-slate-800">
              Daftarkan nama ruangan baru secara otomatis
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Aktifkan jika ada kolom nama ruangan baru di Google Sheets yang belum pernah tersimpan di sistem.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={createRooms}
            disabled={syncing}
            onClick={() => setCreateRooms((prev) => !prev)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none focus:ring-4 focus:ring-sky-500/15 ${
              createRooms ? 'brand-gradient' : 'bg-slate-300'
            } ${syncing ? 'cursor-not-allowed opacity-60' : ''}`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                createRooms ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Notifikasi Hasil Pembaruan */}
      {message && (
        <div
          className={`card-shadow rounded-2xl border p-5 shadow-xs ${
            message.type === 'success'
              ? 'border-emerald-200 bg-emerald-50'
              : message.type === 'warning'
              ? 'border-amber-200 bg-amber-50'
              : 'border-red-200 bg-red-50'
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div
                className={`mt-0.5 shrink-0 ${
                  message.type === 'success'
                    ? 'text-emerald-600'
                    : message.type === 'warning'
                    ? 'text-amber-600'
                    : 'text-red-600'
                }`}
              >
                {message.type === 'success' ? (
                  <CheckCircle2 size={20} />
                ) : message.type === 'warning' ? (
                  <AlertTriangle size={20} />
                ) : (
                  <AlertCircle size={20} />
                )}
              </div>
              <div className="space-y-2">
                <p
                  className={`text-sm font-bold ${
                    message.type === 'success'
                      ? 'text-emerald-900'
                      : message.type === 'warning'
                      ? 'text-amber-900'
                      : 'text-red-900'
                  }`}
                >
                  {message.text}
                </p>

                {message.details && (
                  <div className="space-y-2 text-xs">
                    <div className="flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-2.5 py-1 font-semibold text-slate-700 ring-1 ring-slate-200/70">
                        <CheckCircle2 size={13} className="text-emerald-600" />
                        {message.details.dimasukkan} pemakaian tersimpan
                      </span>
                      {message.details.ruangBaruList.length > 0 && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-2.5 py-1 font-semibold text-sky-700 ring-1 ring-sky-200">
                          <Building2 size={13} />
                          {message.details.ruangBaruList.length} ruangan baru ditambahkan
                        </span>
                      )}
                    </div>

                    {message.details.ruangBaruList.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="font-medium text-emerald-800">Ruangan baru:</span>
                        {message.details.ruangBaruList.map((nama) => (
                          <span
                            key={nama}
                            className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200"
                          >
                            {nama}
                          </span>
                        ))}
                      </div>
                    )}

                    {message.details.ruangTidakCocokList.length > 0 && (
                      <div className="rounded-xl border border-amber-200 bg-white/80 p-3 text-amber-900">
                        <p className="font-semibold">
                          Ruangan berikut belum terdaftar sehingga jadwalnya dilewati:
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {message.details.ruangTidakCocokList.map((nama) => (
                            <span
                              key={nama}
                              className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                            >
                              {nama}
                            </span>
                          ))}
                        </div>
                        <p className="mt-1.5 text-[11px] text-amber-700">
                          Aktifkan tombol &ldquo;Daftarkan nama ruangan baru secara otomatis&rdquo; di atas lalu perbarui lagi.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMessage(null)}
              aria-label="Tutup pemberitahuan"
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-white/70 hover:text-slate-600"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Status & Ringkasan Pembaruan Terakhir (Tanpa Kode JSON) */}
      <div className="card-shadow rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-slate-900">Ringkasan Pembaruan Terakhir</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Catatan kondisi terakhir saat data ruangan diambil dari Google Sheets.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {lastSync && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  isSuccess
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                    : isError
                    ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
                    : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                }`}
              >
                {isSuccess ? (
                  <CheckCircle2 size={14} />
                ) : isError ? (
                  <AlertCircle size={14} />
                ) : (
                  <Clock size={14} />
                )}
                <span>
                  {isSuccess
                    ? 'Berhasil Diperbarui'
                    : isError
                    ? 'Gagal Memperbarui'
                    : 'Belum Pernah Diperbarui'}
                </span>
              </span>
            )}

            <button
              type="button"
              onClick={fetchLastSync}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Segarkan</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 pt-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-24 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : lastSync ? (
          <div className="pt-5 space-y-5">
            {(lastSync.waktu || lastSync.user) && (
              <div className="flex flex-wrap gap-3">
                {lastSync.waktu && (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2 text-xs text-slate-700">
                    <Clock size={14} className="text-sky-600" />
                    <span className="text-slate-500">Terakhir diperbarui:</span>
                    <span className="font-semibold text-slate-900">{formatDate(lastSync.waktu)}</span>
                  </div>
                )}
                {lastSync.user && (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2 text-xs text-slate-700">
                    <User size={14} className="text-sky-600" />
                    <span className="text-slate-500">Oleh:</span>
                    <span className="font-semibold text-slate-900">{formatActor(lastSync.user)}</span>
                  </div>
                )}
              </div>
            )}

            {isError && detail?.error && (
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/80 p-4 text-xs text-red-800">
                <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-600" />
                <div>
                  <p className="font-semibold">Penyebab kegagalan pembaruan terakhir:</p>
                  <p className="mt-1 text-red-700">{detail.error}</p>
                </div>
              </div>
            )}

            {summaryCards.length > 0 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {summaryCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <div
                      key={card.label}
                      className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-4 transition-colors hover:bg-slate-50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-600">{card.label}</span>
                        <span className={`grid h-8 w-8 place-items-center rounded-lg border ${card.tone}`}>
                          <Icon size={16} />
                        </span>
                      </div>
                      <div className="mt-2.5 flex items-baseline gap-1.5">
                        <span className="text-2xl font-extrabold tracking-tight text-slate-900">
                          {card.value}
                        </span>
                        <span className="text-xs font-medium text-slate-500">{card.unit}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">{card.helper}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {lastSync.status === 'belum_pernah' && (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  Belum ada riwayat pembaruan dari Google Sheets
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Klik tombol <strong>Perbarui dari Sheets</strong> di kanan atas untuk mengambil data ruangan pertama kali.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="pt-5 text-center text-xs text-slate-500">
            Status pembaruan belum tersedia.
          </div>
        )}
      </div>

      {/* Modal Konfirmasi Pembaruan */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start gap-3.5">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-sky-100 bg-sky-50 text-sky-600">
                <RefreshCw size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Perbarui Jadwal Ruangan Sekarang?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Sistem mengambil jadwal kuliah terbaru dari Google Sheets dan menggantikan pemakaian hasil impor sebelumnya. Pemakaian yang ditambahkan manual tidak berubah.
                </p>
              </div>
            </div>

            {createRooms && (
              <div className="mb-5 rounded-xl border border-sky-100 bg-sky-50/70 px-3.5 py-2.5 text-xs text-sky-800">
                Nama ruangan baru di Google Sheets akan ikut didaftarkan secara otomatis.
              </div>
            )}

            <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmSync}
                className="inline-flex items-center gap-1.5 rounded-xl brand-gradient px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-sky-600"
              >
                <RefreshCw size={14} />
                <span>Ya, Perbarui Sekarang</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
