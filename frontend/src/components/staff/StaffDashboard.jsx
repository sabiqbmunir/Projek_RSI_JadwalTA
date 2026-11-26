import { useState } from "react";
import StaffSidebar from "./StaffSidebar.jsx";
import StaffProfil from "./StaffProfil.jsx";
import MahasiswaTopbar from "../mahasiswa/MahasiswaTopbar.jsx";
import MahasiswaPesan from "../mahasiswa/MahasiswaPesan.jsx";
import {
  AdminAuditLogView,
  AdminDosenView,
  AdminJadwalView,
  AdminNilaiView,
  DosenBimbinganView,
  DosenJadwalView,
} from "./StaffViews.jsx";

const inputClass =
  "w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-[#0ea5e9] focus:ring-4 focus:ring-sky-500/10";

/**
 * Dashboard modern untuk Dosen dan Admin Divisi TA (menggantikan layout sidebar gelap lama).
 */
export default function StaffDashboard({
  currentUser,
  isRoleAdminTA,
  isRoleDosen,
  handleLogout,
  actionNotice,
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
}) {
  const [activeMenu, setActiveMenu] = useState("profil");

  const renderContent = () => {
    switch (activeMenu) {
      case "profil":
        return <StaffProfil currentUser={currentUser} isRoleAdminTA={isRoleAdminTA} />;
      case "jadwal_sempro":
      case "jadwal_semhas":
      case "jadwal_sidang_akhir":
        return <AdminJadwalView activeMenu={activeMenu} />;
      case "dosen_pembimbing":
        return (
          <AdminDosenView
            dosenList={dosenList}
            onOpenAddModal={() => setShowAddDosenModal(true)}
          />
        );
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
            onOpenReschedule={() =>
              setRescheduleModal({
                open: true,
                jadwalId: 1,
                tanggal: "2026-11-25",
                jam: "10:00",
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
          <MahasiswaTopbar currentUser={currentUser} actionNotice={actionNotice} />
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
                <input
                  type="text"
                  placeholder="Contoh: Rekayasa Perangkat Lunak, Data Science"
                  value={newDosenForm.kepakaran}
                  onChange={(e) =>
                    setNewDosenForm((prev) => ({ ...prev, kepakaran: e.target.value }))
                  }
                  className={inputClass}
                />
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
    </div>
  );
}
