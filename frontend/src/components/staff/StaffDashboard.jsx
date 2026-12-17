import { useState } from "react";
import { Check, X } from "lucide-react";
import StaffSidebar from "./StaffSidebar.jsx";
import StaffProfil from "./StaffProfil.jsx";
import MahasiswaTopbar from "../mahasiswa/MahasiswaTopbar.jsx";
import MahasiswaPesan from "../mahasiswa/MahasiswaPesan.jsx";
import { KEPAKARAN_OPTIONS } from "../../data/kepakaran.js";
import AdminConstraintDosenViewIntegrated from "./AdminConstraintDosenViewIntegrated.jsx";
import GenerateJadwalModal from "./GenerateJadwalModal.jsx";
import { useSesiList } from "../../hooks/useSesiList.js";
import GoogleSheetSyncPanel from "./GoogleSheetSyncPanel.jsx";
import PemakaianRuanganView from "./PemakaianRuanganView.jsx";
import KepakaranSkripsiView from "./KepakaranSkripsiView.jsx";
import { AdminJadwalRekognisiView, DosenRekognisiView } from "./JadwalRekognisiView.jsx";
import {
  AdminPerubahanJadwalView,
  BatalkanJadwalModal,
  DosenJadwalTA,
  HapusHasilGenerateModal,
  UbahJadwalModal,
} from "./PerubahanJadwalView.jsx";
import {
  AdminAuditLogView,
  AdminDosenView,
  AdminJadwalView,
  AdminNilaiView,
  AdminRekapNilaiView,
  DosenBimbinganView,
  StaffDokumenView,
} from "./StaffViews.jsx";

const inputClass =
  "w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-sky-500/10";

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
  approvedStudents,
  pendingRequests,
  approvingNim,
  onTerimaPersetujuan,
  onRefreshBimbingan,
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
}) {
  const [activeMenu, setActiveMenu] = useState("profil");
  // Admin: { mode: "ubah" | "batal", jadwal } dari tabel jadwal sidang
  const [aksiJadwal, setAksiJadwal] = useState(null);
  const { sesiList } = useSesiList();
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
            onOpenGenerateModal={() => setGenerateModalOpen && setGenerateModalOpen(true)}
            onUbahJadwal={isRoleAdminTA ? (jadwal) => setAksiJadwal({ mode: "ubah", jadwal }) : undefined}
            onBatalkanJadwal={isRoleAdminTA ? (jadwal) => setAksiJadwal({ mode: "batal", jadwal }) : undefined}
            onHapusHasilGenerate={isRoleAdminTA ? (info) => setAksiJadwal({ mode: "hapus_generate", ...info }) : undefined}
          />
        );
      case "perubahan_jadwal":
        return isRoleAdminTA ? (
          <AdminPerubahanJadwalView
            jadwalList={jadwalList}
            dosenList={dosenList}
            onNotify={onNotify}
            onJadwalChanged={onRefreshJadwal}
          />
        ) : (
          <StaffProfil currentUser={currentUser} isRoleAdminTA={isRoleAdminTA} />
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
      case "jadwal_rekognisi":
        return isRoleAdminTA ? (
          <AdminJadwalRekognisiView dosenList={dosenList} onNotify={onNotify} />
        ) : (
          <StaffProfil currentUser={currentUser} isRoleAdminTA={isRoleAdminTA} />
        );
      case "penilaian_rekognisi":
        return <DosenRekognisiView onNotify={onNotify} />;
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
          <div className="space-y-6">
            <GoogleSheetSyncPanel onNotify={onNotify} />
            <PemakaianRuanganView onNotify={onNotify} />
          </div>
        ) : (
          <StaffProfil currentUser={currentUser} isRoleAdminTA={isRoleAdminTA} />
        );
      case "daftar_nilai":
        return <AdminRekapNilaiView onNotify={onNotify} />;
      case "input_nilai":
        return (
          <AdminNilaiView
            onNotify={onNotify}
            isRoleAdminTA={isRoleAdminTA}
            currentUser={currentUser}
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
          <DosenJadwalTA
            jadwalList={jadwalList}
            jadwalLoading={jadwalLoading}
            onRefreshJadwal={onRefreshJadwal}
            currentUser={currentUser}
            onNotify={onNotify}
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
    <div className="flex min-h-screen app-bg font-sans text-slate-800">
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
                  className="rounded-xl brand-gradient px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-sky-600"
                >
                  Simpan Dosen
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {aksiJadwal?.mode === "ubah" && (
        <UbahJadwalModal
          jadwal={aksiJadwal.jadwal}
          dosenList={dosenList}
          onNotify={onNotify}
          onClose={() => setAksiJadwal(null)}
          onSaved={() => {
            setAksiJadwal(null);
            if (onRefreshJadwal) onRefreshJadwal();
          }}
        />
      )}
      {aksiJadwal?.mode === "hapus_generate" && (
        <HapusHasilGenerateModal
          jenisSidang={aksiJadwal.jenisSidang}
          title={aksiJadwal.title}
          rows={aksiJadwal.rows}
          onNotify={onNotify}
          onClose={() => setAksiJadwal(null)}
          onSaved={() => {
            setAksiJadwal(null);
            if (onRefreshJadwal) onRefreshJadwal();
          }}
        />
      )}
      {aksiJadwal?.mode === "batal" && (
        <BatalkanJadwalModal
          jadwal={aksiJadwal.jadwal}
          onNotify={onNotify}
          onClose={() => setAksiJadwal(null)}
          onSaved={() => {
            setAksiJadwal(null);
            if (onRefreshJadwal) onRefreshJadwal();
          }}
        />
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
                  className="rounded-xl bg-orange-700 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-orange-800 disabled:bg-slate-300"
                >
                  {cancellingBimbingan ? "Memproses..." : "Kirim Pengajuan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <GenerateJadwalModal
        open={Boolean(generateModalOpen)}
        onClose={() => setGenerateModalOpen && setGenerateModalOpen(false)}
        onNotify={onNotify}
        sesiList={sesiList}
        onTersimpan={() => {
          if (onRefreshJadwal) onRefreshJadwal();
          if (onRefreshAuditLogs) onRefreshAuditLogs(false);
        }}
      />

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
                          ? "cursor-pointer border-brand-500 bg-sky-50/80 text-slate-900"
                          : "cursor-pointer border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={alreadyOwned || kepakaranModal.submitting}
                          onChange={() => toggleKepakaranChoice(item)}
                          className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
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
                  className="rounded-xl brand-gradient px-5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-600 disabled:cursor-not-allowed disabled:bg-slate-300"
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

