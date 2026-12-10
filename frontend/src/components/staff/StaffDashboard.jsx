import { useState } from "react";
import { Check, X } from "lucide-react";
import StaffSidebar from "./StaffSidebar.jsx";
import StaffProfil from "./StaffProfil.jsx";
import MahasiswaTopbar from "../mahasiswa/MahasiswaTopbar.jsx";
import MahasiswaPesan from "../mahasiswa/MahasiswaPesan.jsx";
import { KEPAKARAN_OPTIONS } from "../../data/kepakaran.js";
import AdminConstraintDosenViewIntegrated from "./AdminConstraintDosenViewIntegrated.jsx";
import GoogleSheetSyncPanel from "./GoogleSheetSyncPanel.jsx";
import KepakaranSkripsiView from "./KepakaranSkripsiView.jsx";
import {
  AdminAuditLogView,
  AdminDosenView,
  AdminJadwalView,
  AdminNilaiView,
  AdminRekapNilaiView,
  DosenBimbinganView,
  DosenJadwalView,
  StaffDokumenView,
} from "./StaffViews.jsx";

const inputClass =
  "w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-[#0ea5e9] focus:ring-4 focus:ring-sky-500/10";

const MAX_HARI_KERJA = 14;

/** Menghitung tanggal akhir (YYYY-MM-DD) dari tanggal mulai + jumlah hari kerja (Senin-Jumat). */
function hitungTanggalAkhir(tanggalMulai, jumlahHari) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggalMulai || "")) return tanggalMulai || "";
  const target = Math.max(1, Math.min(MAX_HARI_KERJA, Number(jumlahHari) || 1));
  const d = new Date(`${tanggalMulai}T00:00:00Z`);
  let count = 0;
  let lastIso = tanggalMulai;
  while (count < target) {
    const w = d.getUTCDay();
    if (w !== 0 && w !== 6) {
      count += 1;
      lastIso = d.toISOString().slice(0, 10);
    }
    if (count < target) d.setUTCDate(d.getUTCDate() + 1);
  }
  return lastIso;
}

/** Menghitung jumlah hari kerja (Senin-Jumat) inklusif di antara tanggalMulai dan tanggalAkhir. */
function hitungJumlahHariKerja(tanggalMulai, tanggalAkhir) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggalMulai || "") || !/^\d{4}-\d{2}-\d{2}$/.test(tanggalAkhir || "")) {
    return null;
  }
  if (tanggalAkhir < tanggalMulai) return 0;
  const cur = new Date(`${tanggalMulai}T00:00:00Z`);
  const end = new Date(`${tanggalAkhir}T00:00:00Z`);
  let count = 0;
  while (cur <= end && count <= MAX_HARI_KERJA + 1) {
    const w = cur.getUTCDay();
    if (w !== 0 && w !== 6) count += 1;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return count;
}

/**
 * Dashboard modern untuk Dosen dan Admin Divisi TA (menggantikan layout sidebar gelap lama).
 */
export default function StaffDashboard({
  currentUser,
  isRoleAdminTA,
  isRoleDosen,
  handleLogout,
  actionNotice,
  onNotify,
  dosenList,
  auditLogs,
  auditMeta,
  auditFilters,
  auditLoading,
  onUpdateAuditFilters,
  onResetAuditFilters,
  onRefreshAuditLogs,
  onAddDosen,
  showAddDosenModal,
  setShowAddDosenModal,
  newDosenForm,
  setNewDosenForm,
  nilaiList,
  onUpdateNilai,
  onSaveNilai,
  approvedStudents,
  pendingRequests,
  approvingNim,
  onTerimaPersetujuan,
  onRefreshBimbingan,
  rescheduleModal,
  setRescheduleModal,
  onRescheduleSubmit,
  cancelModal,
  setCancelModal,
  cancellingBimbingan = false,
  onCancelBimbinganSubmit,
  inboxMessages = [],
  sentMessages = [],
  messageContacts = [],
  onSendMessage,
  onMarkMessageRead,
  onRefreshMessages,
  onRefreshDosen,
  onAddDosenKepakaran,
  jadwalList = [],
  jadwalLoading = false,
  onRefreshJadwal,
  generateModalOpen = false,
  setGenerateModalOpen,
  generatingJadwal = false,
  generateResult = null,
  setGenerateResult,
  onGenerateJadwal,
}) {
  const [activeMenu, setActiveMenu] = useState("profil");
  const [genForm, setGenForm] = useState({
    tanggalMulai: "2026-12-07",
    tanggalAkhir: hitungTanggalAkhir("2026-12-07", 5),
    jumlahHari: 5,
    jumlahSesi: 9,
    jamMulaiPertama: "08:00",
    durasiMenit: 60,
  });

  const handleGenTanggalMulaiChange = (nextMulai) => {
    setGenForm((prev) => ({
      ...prev,
      tanggalMulai: nextMulai,
      tanggalAkhir: nextMulai ? hitungTanggalAkhir(nextMulai, prev.jumlahHari) : prev.tanggalAkhir,
    }));
  };

  const handleGenTanggalAkhirChange = (nextAkhir) => {
    setGenForm((prev) => {
      const workDays = hitungJumlahHariKerja(prev.tanggalMulai, nextAkhir);
      if (workDays === null || workDays === 0) {
        return { ...prev, tanggalAkhir: nextAkhir };
      }
      const clampedDays = Math.min(MAX_HARI_KERJA, Math.max(1, workDays));
      return {
        ...prev,
        tanggalAkhir: nextAkhir,
        jumlahHari: clampedDays,
      };
    });
  };

  const handleGenJumlahHariChange = (rawValue) => {
    const nextDays = Math.max(1, Math.min(MAX_HARI_KERJA, Number(rawValue) || 1));
    setGenForm((prev) => ({
      ...prev,
      jumlahHari: nextDays,
      tanggalAkhir: hitungTanggalAkhir(prev.tanggalMulai, nextDays),
    }));
  };

  const genWorkDaysBetween = hitungJumlahHariKerja(genForm.tanggalMulai, genForm.tanggalAkhir);
  const genDateRangeInvalid =
    !genForm.tanggalMulai || !genForm.tanggalAkhir || genForm.tanggalAkhir < genForm.tanggalMulai;
  const genExceedsMaxDays = genWorkDaysBetween !== null && genWorkDaysBetween > MAX_HARI_KERJA;

  const submitGenerateJadwal = (dryRun) => {
    if (!onGenerateJadwal || genDateRangeInvalid) return;
    onGenerateJadwal({
      tanggalMulai: genForm.tanggalMulai,
      jumlahHari: genForm.jumlahHari,
      jumlahSesi: genForm.jumlahSesi,
      jamMulaiPertama: genForm.jamMulaiPertama,
      durasiMenit: genForm.durasiMenit,
      dryRun,
    });
  };
  const [kepakaranModal, setKepakaranModal] = useState({
    open: false,
    dosen: null,
    selected: [],
    submitting: false,
    error: "",
  });

  const openKepakaranModal = (dosen) => {
    setKepakaranModal({
      open: true,
      dosen,
      selected: [],
      submitting: false,
      error: "",
    });
  };

  const closeKepakaranModal = () => {
    if (kepakaranModal.submitting) return;
    setKepakaranModal({
      open: false,
      dosen: null,
      selected: [],
      submitting: false,
      error: "",
    });
  };

  const toggleKepakaranChoice = (item) => {
    if (kepakaranModal.submitting) return;
    setKepakaranModal((prev) => ({
      ...prev,
      error: "",
      selected: prev.selected.includes(item)
        ? prev.selected.filter((x) => x !== item)
        : [...prev.selected, item],
    }));
  };

  const handleSubmitKepakaran = async (e) => {
    e.preventDefault();
    if (!kepakaranModal.dosen || kepakaranModal.selected.length === 0 || kepakaranModal.submitting) {
      return;
    }
    setKepakaranModal((prev) => ({ ...prev, submitting: true, error: "" }));
    try {
      if (onAddDosenKepakaran) {
        await onAddDosenKepakaran(kepakaranModal.dosen.nip, kepakaranModal.selected);
      }
      setKepakaranModal({
        open: false,
        dosen: null,
        selected: [],
        submitting: false,
        error: "",
      });
    } catch (err) {
      setKepakaranModal((prev) => ({
        ...prev,
        submitting: false,
        error: err?.message || "Gagal menambahkan bidang kepakaran.",
      }));
    }
  };

  const existingKepakaranSet = new Set(
    (kepakaranModal.dosen?.kepakaran || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
  );
  const allKepakaranOwned =
    kepakaranModal.open &&
    KEPAKARAN_OPTIONS.every((item) => existingKepakaranSet.has(item));

  const renderContent = () => {
    switch (activeMenu) {
      case "profil":
        return <StaffProfil currentUser={currentUser} isRoleAdminTA={isRoleAdminTA} />;
      case "jadwal_sempro":
      case "jadwal_semhas":
      case "jadwal_sidang_akhir":
        return (
          <AdminJadwalView
            activeMenu={activeMenu}
            jadwalList={jadwalList}
            jadwalLoading={jadwalLoading}
            onRefreshJadwal={onRefreshJadwal}
            onOpenGenerateModal={() => {
              if (setGenerateResult) setGenerateResult(null);
              if (setGenerateModalOpen) setGenerateModalOpen(true);
            }}
          />
        );
      case "dosen_pembimbing":
        return (
          <AdminDosenView
            dosenList={dosenList}
            onOpenAddModal={() => setShowAddDosenModal(true)}
            onOpenKepakaranModal={
              isRoleAdminTA && onAddDosenKepakaran ? openKepakaranModal : undefined
            }
          />
        );
      case "constraint_dosen":
        return isRoleAdminTA ? (
          <AdminConstraintDosenViewIntegrated
            dosenList={dosenList}
            onNotify={onNotify}
          />
        ) : (
          <StaffProfil currentUser={currentUser} isRoleAdminTA={isRoleAdminTA} />
        );
      case "sync_google_sheets":
        return isRoleAdminTA ? (
          <GoogleSheetSyncPanel onNotify={onNotify} />
        ) : (
          <StaffProfil currentUser={currentUser} isRoleAdminTA={isRoleAdminTA} />
        );
      case "daftar_nilai":
        return <AdminRekapNilaiView onNotify={onNotify} />;
      case "input_nilai":
        return (
          <AdminNilaiView
            nilaiList={nilaiList}
            onUpdateNilai={onUpdateNilai}
            onSaveNilai={onSaveNilai}
          />
        );
      case "audit_log":
        return (
          <AdminAuditLogView
            auditLogs={auditLogs}
            auditMeta={auditMeta}
            auditFilters={auditFilters}
            auditLoading={auditLoading}
            onUpdateFilters={onUpdateAuditFilters}
            onResetFilters={onResetAuditFilters}
            onRefresh={() => onRefreshAuditLogs && onRefreshAuditLogs(true)}
          />
        );
      case "jadwal_ta_dosen":
        return (
          <DosenJadwalView
            jadwalList={jadwalList}
            jadwalLoading={jadwalLoading}
            onRefreshJadwal={onRefreshJadwal}
            onOpenReschedule={(row) =>
              setRescheduleModal({
                open: true,
                jadwalId: row?.id_jadwal || 1,
                tanggal: row?.tanggal || "2026-12-14",
                jam: row?.jam_mulai || "10:00",
                alasan: "",
              })
            }
          />
        );
      case "mahasiswa_bimbingan":
        return (
          <DosenBimbinganView
            approvedStudents={approvedStudents}
            pendingRequests={pendingRequests}
            approvingNim={approvingNim}
            onTerimaPersetujuan={onTerimaPersetujuan}
            onOpenPembatalan={(student) =>
              setCancelModal({
                open: true,
                nim: student.nim,
                nama: student.nama,
                tanggal: new Date().toISOString().slice(0, 10),
                alasan: "",
              })
            }
            onRefreshBimbingan={onRefreshBimbingan}
          />
        );
      case "kepakaran_skripsi":
        return <KepakaranSkripsiView />;
      case "dokumen_mahasiswa":
        return isRoleAdminTA ? (
          <StaffDokumenView isRoleAdminTA={isRoleAdminTA} onNotify={onNotify} />
        ) : (
          <StaffProfil currentUser={currentUser} isRoleAdminTA={isRoleAdminTA} />
        );
      case "pesan":
        return (
          <MahasiswaPesan
            inboxMessages={inboxMessages}
            sentMessages={sentMessages}
            messageContacts={messageContacts}
            onSendMessage={onSendMessage}
            onMarkMessageRead={onMarkMessageRead}
            onRefreshMessages={onRefreshMessages}
          />
        );
      default:
        return <StaffProfil currentUser={currentUser} isRoleAdminTA={isRoleAdminTA} />;
    }
  };

  const handleSelectMenu = (menuId) => {
    setActiveMenu(menuId);
    if (menuId === "mahasiswa_bimbingan" && onRefreshBimbingan) {
      onRefreshBimbingan();
    } else if (menuId === "pesan" && onRefreshMessages) {
      onRefreshMessages();
    } else if (menuId === "audit_log" && onRefreshAuditLogs) {
      onRefreshAuditLogs(false);
    } else if (menuId === "dosen_pembimbing" && onRefreshDosen) {
      onRefreshDosen();
    } else if (
      (menuId === "jadwal_sempro" ||
        menuId === "jadwal_semhas" ||
        menuId === "jadwal_sidang_akhir" ||
        menuId === "jadwal_ta_dosen") &&
      onRefreshJadwal
    ) {
      onRefreshJadwal();
    }
  };

  return (
    <div className="flex min-h-screen bg-[#eff3f8] font-sans text-slate-800">
      <StaffSidebar
        isRoleAdminTA={isRoleAdminTA}
        isRoleDosen={isRoleDosen}
        activeMenu={activeMenu}
        onSelect={handleSelectMenu}
        onLogout={handleLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <main className="min-w-0 flex-1 p-8 pt-6">
          <MahasiswaTopbar
            currentUser={currentUser}
            actionNotice={actionNotice}
            inboxMessages={inboxMessages}
            onMarkMessageRead={onMarkMessageRead}
            onOpenPesan={() => handleSelectMenu("pesan")}
/>
          <div className="mt-7">{renderContent()}</div>
        </main>
      </div>

      {/* Modal Tambah Dosen */}
      {showAddDosenModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="mb-1 text-base font-bold text-slate-900">
              Tambah Dosen Pembimbing Baru
            </h3>
            <p className="mb-5 text-xs text-slate-500">
              Data dosen akan otomatis didaftarkan ke tabel Dosen & Dosen_Kepakaran
            </p>

            <form onSubmit={onAddDosen} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Lengkap & Gelar
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Dr. Eng. Irwan Santosa, M.T."
                  value={newDosenForm.nama}
                  onChange={(e) =>
                    setNewDosenForm((prev) => ({ ...prev, nama: e.target.value }))
                  }
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  NIP (Nomor Induk Pegawai)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: 198501012010011002"
                  value={newDosenForm.nip}
                  onChange={(e) =>
                    setNewDosenForm((prev) => ({ ...prev, nip: e.target.value }))
                  }
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Resmi
                </label>
                <input
                  type="email"
                  placeholder="nama@staff.uns.ac.id"
                  value={newDosenForm.email}
                  onChange={(e) =>
                    setNewDosenForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Bidang Kepakaran
                </label>
                <select
                  value={newDosenForm.kepakaran}
                  onChange={(e) =>
                    setNewDosenForm((prev) => ({ ...prev, kepakaran: e.target.value }))
                  }
                  className={inputClass}
                >
                  <option value="">-- Pilih Bidang Kepakaran --</option>
                  {KEPAKARAN_OPTIONS.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddDosenModal(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#0ea5e9] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-sky-600"
                >
                  Simpan Dosen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reschedule Jadwal (Dosen) */}
      {rescheduleModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="mb-1 text-base font-bold text-slate-900">
              Form Pengajuan Reschedule Jadwal
            </h3>
            <p className="mb-5 text-xs text-slate-500">
              Ajukan usulan tanggal dan waktu pengganti untuk sidang tugas akhir
            </p>

            <form onSubmit={onRescheduleSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal Usulan Baru
                </label>
                <input
                  type="date"
                  value={rescheduleModal.tanggal}
                  onChange={(e) =>
                    setRescheduleModal((prev) => ({ ...prev, tanggal: e.target.value }))
                  }
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Jam Mulai Usulan
                </label>
                <input
                  type="time"
                  value={rescheduleModal.jam}
                  onChange={(e) =>
                    setRescheduleModal((prev) => ({ ...prev, jam: e.target.value }))
                  }
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Alasan Perubahan Jadwal
                </label>
                <textarea
                  rows={3}
                  placeholder="Masukkan alasan berhalangan atau perubahan waktu secara jelas..."
                  value={rescheduleModal.alasan}
                  onChange={(e) =>
                    setRescheduleModal((prev) => ({ ...prev, alasan: e.target.value }))
                  }
                  className={inputClass}
                  required
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() =>
                    setRescheduleModal({
                      open: false,
                      jadwalId: null,
                      tanggal: "",
                      jam: "",
                      alasan: "",
                    })
                  }
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-amber-600"
                >
                  Kirim Pengajuan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Pembatalan Dosen Pembimbing (Tabel 1 Mahasiswa Bimbingan) */}
      {cancelModal?.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="mb-1 text-base font-bold text-slate-900">
              Form Pembatalan Dosen Pembimbing
            </h3>
            <p className="mb-5 text-xs text-slate-500">
              Ajukan pembatalan bimbingan untuk {cancelModal.nama} ({cancelModal.nim})
            </p>

            <form onSubmit={onCancelBimbinganSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={cancelModal.tanggal}
                  onChange={(e) =>
                    setCancelModal((prev) => ({ ...prev, tanggal: e.target.value }))
                  }
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Alasan Pembatalan Dosen Pembimbing
                </label>
                <textarea
                  rows={3}
                  placeholder="Masukkan alasan pembatalan dosen pembimbing secara jelas..."
                  value={cancelModal.alasan}
                  onChange={(e) =>
                    setCancelModal((prev) => ({ ...prev, alasan: e.target.value }))
                  }
                  className={inputClass}
                  required
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  disabled={cancellingBimbingan}
                  onClick={() =>
                    setCancelModal({
                      open: false,
                      nim: "",
                      nama: "",
                      tanggal: "",
                      alasan: "",
                    })
                  }
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={cancellingBimbingan}
                  className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-amber-600 disabled:bg-slate-300"
                >
                  {cancellingBimbingan ? "Memproses..." : "Kirim Pengajuan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Generate Jadwal Otomatis (Admin TA) */}
      {generateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="mb-1 text-base font-bold text-slate-900">
              Generate Jadwal Sidang Otomatis
            </h3>
            <p className="mb-5 text-xs text-slate-500">
              Menjadwalkan mahasiswa dengan berkas pendaftaran berstatus <span className="font-semibold text-emerald-700">approve</span> &amp; belum terjadwal berdasarkan topik kepakaran, 2 pembimbing disetujui, dan ketersediaan dosen.
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  value={genForm.tanggalMulai}
                  onChange={(e) => handleGenTanggalMulaiChange(e.target.value)}
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal Akhir
                </label>
                <input
                  type="date"
                  min={genForm.tanggalMulai || undefined}
                  value={genForm.tanggalAkhir}
                  onChange={(e) => handleGenTanggalAkhirChange(e.target.value)}
                  className={inputClass}
                  required
                />
                {genDateRangeInvalid ? (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    Tanggal akhir harus sama atau setelah tanggal mulai.
                  </p>
                ) : genExceedsMaxDays ? (
                  <p className="mt-1 text-[11px] font-medium text-amber-600">
                    Maksimal {MAX_HARI_KERJA} hari kerja; periode dibatasi ke {genForm.jumlahHari} hari kerja.
                  </p>
                ) : null}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Jumlah Hari Kerja (Senin–Jumat)
                </label>
                <input
                  type="number"
                  min={1}
                  max={MAX_HARI_KERJA}
                  value={genForm.jumlahHari}
                  onChange={(e) => handleGenJumlahHariChange(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Jam Mulai Sesi 1
                </label>
                <input
                  type="time"
                  value={genForm.jamMulaiPertama}
                  onChange={(e) => setGenForm((prev) => ({ ...prev, jamMulaiPertama: e.target.value }))}
                  className={inputClass}
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Jumlah Sesi per Hari
                </label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={genForm.jumlahSesi}
                  onChange={(e) => setGenForm((prev) => ({ ...prev, jumlahSesi: Number(e.target.value) || 9 }))}
                  className={inputClass}
                  title="Jumlah Sesi"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Durasi per Sesi (menit)
                </label>
                <input
                  type="number"
                  min={15}
                  max={180}
                  value={genForm.durasiMenit}
                  onChange={(e) => setGenForm((prev) => ({ ...prev, durasiMenit: Number(e.target.value) || 60 }))}
                  className={inputClass}
                  title="Durasi Menit"
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={generatingJadwal}
                onClick={() => setGenerateModalOpen && setGenerateModalOpen(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={generatingJadwal || genDateRangeInvalid}
                onClick={() => submitGenerateJadwal(true)}
                className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100 disabled:opacity-50"
              >
                {generatingJadwal ? "Memproses..." : "Preview (Dry Run)"}
              </button>
              <button
                type="button"
                disabled={generatingJadwal || genDateRangeInvalid}
                onClick={() => submitGenerateJadwal(false)}
                className="rounded-xl bg-[#0ea5e9] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-sky-600 disabled:bg-slate-300"
              >
                {generatingJadwal ? "Menyimpan..." : "Generate & Simpan ke DB"}
              </button>
            </div>

            {generateResult && (
              <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                    Mode: {generateResult.dryRun ? "Preview (Belum Disimpan)" : "Tersimpan ke Database"}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">
                    Terjadwal: {generateResult.total_dijadwalkan}
                  </span>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">
                    Gagal: {generateResult.total_gagal}
                  </span>
                </div>

                {generateResult.jadwal?.length > 0 && (
                  <div className="max-h-52 overflow-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-slate-50 font-bold text-slate-600">
                        <tr>
                          <th className="px-3 py-2">Tanggal / Sesi</th>
                          <th className="px-3 py-2">Mahasiswa</th>
                          <th className="px-3 py-2">Jenis / Ruangan</th>
                          <th className="px-3 py-2">4 Penguji</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {generateResult.jadwal.map((j) => (
                          <tr key={`${j.nim}-${j.jenis_sidang}`}>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <div className="font-semibold">{j.hari}, {j.tanggal}</div>
                              <div className="text-slate-500">Sesi {j.sesi} ({j.jam_mulai.slice(0, 5)}-{j.jam_selesai.slice(0, 5)})</div>
                            </td>
                            <td className="px-3 py-2">
                              <div className="font-semibold">{j.nama}</div>
                              <div className="font-mono text-slate-500">{j.nim} · {j.kepakaran}</div>
                            </td>
                            <td className="px-3 py-2">
                              <div className="font-semibold">{j.jenis_sidang}</div>
                              <div className="text-slate-500">{j.nama_ruangan}</div>
                            </td>
                            <td className="px-3 py-2">
                              <div>Pemb: {j.pembimbing.join(", ")}</div>
                              <div>Penguji: {j.penguji_kepakaran.map((p) => `${p.nama} (bobot ${p.bobot})`).join(", ")}</div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {generateResult.gagal?.length > 0 && (
                  <div className="max-h-40 overflow-auto rounded-xl border border-amber-200 bg-amber-50/50 p-3 text-[11px] text-amber-900">
                    <div className="mb-1.5 font-bold">Daftar Mahasiswa Gagal Dijadwalkan:</div>
                    <ul className="space-y-1">
                      {generateResult.gagal.map((g) => (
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
      )}

      {/* Modal Tambah Bidang Kepakaran Dosen (SuperAdmin) */}
      {kepakaranModal.open && kepakaranModal.dosen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          onClick={closeKepakaranModal}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-1 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Tambah Bidang Kepakaran
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Pilih bidang kepakaran untuk{" "}
                  <span className="font-semibold text-slate-700">
                    {kepakaranModal.dosen.nama}
                  </span>{" "}
                  (<span className="font-mono">{kepakaranModal.dosen.nip}</span>)
                </p>
              </div>
              <button
                type="button"
                onClick={closeKepakaranModal}
                disabled={kepakaranModal.submitting}
                aria-label="Tutup modal kepakaran"
                className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitKepakaran} className="mt-4 space-y-2.5">
              <div className="space-y-2">
                {KEPAKARAN_OPTIONS.map((item) => {
                  const alreadyOwned = existingKepakaranSet.has(item);
                  const isSelected = kepakaranModal.selected.includes(item);
                  const checked = alreadyOwned || isSelected;

                  return (
                    <label
                      key={item}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${
                        alreadyOwned
                          ? "cursor-not-allowed border-emerald-200 bg-emerald-50/60 text-slate-600"
                          : isSelected
                          ? "cursor-pointer border-[#0ea5e9] bg-sky-50/80 text-slate-900"
                          : "cursor-pointer border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={alreadyOwned || kepakaranModal.submitting}
                          onChange={() => toggleKepakaranChoice(item)}
                          className="h-4 w-4 rounded border-slate-300 text-[#0ea5e9] focus:ring-[#0ea5e9]"
                        />
                        <span className="font-semibold">{item}</span>
                      </span>

                      {alreadyOwned ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <Check size={11} />
                          Sudah dimiliki
                        </span>
                      ) : isSelected ? (
                        <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                          Dipilih
                        </span>
                      ) : null}
                    </label>
                  );
                })}
              </div>

              {allKepakaranOwned && (
                <p className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                  Dosen ini sudah memiliki seluruh bidang kepakaran yang tersedia.
                </p>
              )}

              {kepakaranModal.error && (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {kepakaranModal.error}
                </p>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={kepakaranModal.submitting}
                  onClick={closeKepakaranModal}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    allKepakaranOwned ||
                    kepakaranModal.selected.length === 0 ||
                    kepakaranModal.submitting
                  }
                  className="rounded-xl bg-[#0ea5e9] px-5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-600 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {kepakaranModal.submitting ? "Menyimpan..." : "OK"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
