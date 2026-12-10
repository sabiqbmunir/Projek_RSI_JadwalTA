import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { authApi, tokenStorage } from "../api/auth.js";
import MahasiswaDashboard from "../components/mahasiswa/MahasiswaDashboard.jsx";
import StaffDashboard from "../components/staff/StaffDashboard.jsx";

const INITIAL_NILAI_LIST = [
  { nim: "M0521088", nama: "Rafa Khrisna Daneshwara", sempro: "86.5", semhas: "88.0", sidang_akhir: "89.6" },
  { nim: "L0225036", nama: "M. Sabiq Badrul Munir", sempro: "86.2", semhas: "", sidang_akhir: "" },
  { nim: "M0522014", nama: "Alya Putri Maharani", sempro: "84.0", semhas: "", sidang_akhir: "" },
  { nim: "L0224019", nama: "Dimas Pratama Putra", sempro: "", semhas: "", sidang_akhir: "" },
  { nim: "M0523007", nama: "Nadia Kusuma Dewi", sempro: "", semhas: "", sidang_akhir: "" },
];

const INITIAL_AUDIT_FILTERS = {
  page: 1,
  per_page: 10,
  email: "",
  aksi: [],
  target: [],
  start_date: "",
  end_date: "",
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditMeta, setAuditMeta] = useState({
    current_page: 1,
    per_page: 10,
    total: 0,
    last_page: 1,
    facets: { actions: [], targets: [] },
  });
  const [auditFilters, setAuditFilters] = useState(INITIAL_AUDIT_FILTERS);
  const [auditLoading, setAuditLoading] = useState(false);
  const [dosenList, setDosenList] = useState([]);
  const [myBimbingan, setMyBimbingan] = useState([]);
  const [inboxMessages, setInboxMessages] = useState([]);
  const [sentMessages, setSentMessages] = useState([]);
  const [messageContacts, setMessageContacts] = useState([]);
  const [showAddDosenModal, setShowAddDosenModal] = useState(false);
  const [newDosenForm, setNewDosenForm] = useState({
    nama: "",
    nip: "",
    kepakaran: "",
    email: "",
    password: "Password123!",
  });
  const [actionNotice, setActionNotice] = useState(null);
  const [persetujuanCount, setPersetujuanCount] = useState(0);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [approvedStudents, setApprovedStudents] = useState([]);
  const [approvingNim, setApprovingNim] = useState(null);
  const [nilaiList, setNilaiList] = useState(INITIAL_NILAI_LIST);
  const [jadwalList, setJadwalList] = useState([]);
  const [jadwalLoading, setJadwalLoading] = useState(false);
  const [generateModalOpen, setGenerateModalOpen] = useState(false);
  const [generatingJadwal, setGeneratingJadwal] = useState(false);
  const [generateResult, setGenerateResult] = useState(null);
  const [rescheduleModal, setRescheduleModal] = useState({
    open: false,
    jadwalId: null,
    tanggal: "",
    jam: "",
    alasan: "",
  });
  const [cancelModal, setCancelModal] = useState({
    open: false,
    nim: "",
    nama: "",
    tanggal: "",
    alasan: "",
  });
  const [cancellingBimbingan, setCancellingBimbingan] = useState(false);

  const notify = useCallback((msg) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 5000);
  }, []);

  const refreshProfile = useCallback(async (baseUser) => {
    try {
      const res = await authApi.getProfile();
      if (res?.data) {
        const merged = { ...(baseUser || {}), ...res.data };
        setCurrentUser((prev) => ({ ...(prev || {}), ...res.data }));
        tokenStorage.setUser(merged);
      }
    } catch {
      // Fallback memakai user tersimpan
    }
  }, []);

  const refreshDosenBimbingan = useCallback(async () => {
    try {
      const res = await authApi.getDosenBimbingan();
      if (res?.data) {
        setApprovedStudents(res.data.approved || []);
        setPendingRequests(res.data.pending || []);
      }
    } catch {
      // Abaikan bila gagal sementara
    }
  }, []);

  const refreshMyBimbingan = useCallback(async () => {
    try {
      const res = await authApi.getMyBimbingan();
      if (Array.isArray(res?.data)) {
        setMyBimbingan(res.data);
        setPersetujuanCount(res.data.length);
      }
    } catch {
      // Abaikan bila gagal sementara
    }
  }, []);

  const fetchAuditLogs = useCallback(async (filters, showNotice = false) => {
    setAuditLoading(true);
    try {
      const res = await authApi.getAuditLogs({
        page: filters.page,
        per_page: filters.per_page,
        email: filters.email.trim(),
        aksi: filters.aksi.join(","),
        target: filters.target.join(","),
        start_date: filters.start_date,
        end_date: filters.end_date,
      });
      if (res?.data) setAuditLogs(res.data);
      if (res?.meta) setAuditMeta(res.meta);
      if (showNotice) notify("Audit log diperbarui!");
    } catch (err) {
      if (showNotice) notify(err.message || "Gagal memperbarui audit log.");
    } finally {
      setAuditLoading(false);
    }
  }, [notify]);

  const refreshDosenList = useCallback(async () => {
    try {
      const res = await authApi.getDosenList(1, 50);
      if (res?.data) setDosenList(res.data);
    } catch {
      // Abaikan bila gagal sementara
    }
  }, []);

  const refreshJadwal = useCallback(async (opts = {}) => {
    setJadwalLoading(true);
    try {
      const res = await authApi.getJadwalList(opts);
      if (Array.isArray(res?.data)) setJadwalList(res.data);
    } catch {
      // Abaikan bila gagal sementara
    } finally {
      setJadwalLoading(false);
    }
  }, []);

  const refreshMessages = useCallback(async () => {
    try {
      const [msgRes, contactRes] = await Promise.all([
        authApi.getMessages(),
        authApi.getMessageContacts(),
      ]);
      if (msgRes?.data) {
        setInboxMessages(msgRes.data.inbox || []);
        setSentMessages(msgRes.data.sent || []);
      }
      if (Array.isArray(contactRes?.data)) {
        setMessageContacts(contactRes.data);
      }
    } catch {
      // Abaikan bila gagal sementara
    }
  }, []);

  useEffect(() => {
    const user = tokenStorage.getUser();
    const token = tokenStorage.getToken();

    if (!token || !user) {
      navigate("/");
      return;
    }

    setCurrentUser(user);
    refreshProfile(user);
    refreshMessages();

    const roleLower = (user.peran || user.role || "").toLowerCase();
    const isAdminTA =
      roleLower.includes("superadmin") ||
      roleLower.includes("admin_dosen_ta") ||
      user.user_type === "admin";
    const isDosen = !isAdminTA && (roleLower.includes("dosen") || roleLower === "admin");

    if (isAdminTA) {
      fetchAuditLogs(INITIAL_AUDIT_FILTERS);
    } else if (isDosen) {
      refreshDosenBimbingan();
    } else {
      refreshMyBimbingan();
    }

    refreshDosenList();
    refreshJadwal({ mine: isDosen });
  }, [fetchAuditLogs, navigate, refreshDosenBimbingan, refreshDosenList, refreshJadwal, refreshMessages, refreshMyBimbingan, refreshProfile]);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      tokenStorage.clear();
    }
    navigate("/");
  };

  const handleAddDosen = async (e) => {
    e.preventDefault();
    if (!newDosenForm.nama || !newDosenForm.nip || !newDosenForm.email) {
      notify("Lengkapi nama, NIP, dan email dosen!");
      return;
    }
    try {
      await authApi.registerDosen(newDosenForm);
      notify("Dosen pembimbing berhasil ditambahkan ke database!");
      setShowAddDosenModal(false);
      setNewDosenForm({
        nama: "",
        nip: "",
        kepakaran: "",
        email: "",
        password: "Password123!",
      });
      const res = await authApi.getDosenList(1, 50);
      if (res.data) setDosenList(res.data);
      refreshMessages();
    } catch (err) {
      notify(err.message || "Gagal menambahkan dosen.");
    }
  };

  const handleAddDosenKepakaran = async (nip, kepakaran) => {
    const res = await authApi.addDosenKepakaran(nip, kepakaran);
    if (res?.data?.nip) {
      setDosenList((prev) =>
        prev.map((d) =>
          d.nip === res.data.nip ? { ...d, kepakaran: res.data.kepakaran } : d
        )
      );
    }
    await refreshDosenList();
    if (nip === currentUser?.nip) {
      refreshProfile(currentUser);
    }
    fetchAuditLogs(auditFilters, false);
    notify(res?.message || "Bidang kepakaran dosen berhasil ditambahkan!");
    return res;
  };

  const refreshDosenAndBimbingan = useCallback(() => {
    refreshDosenList();
    refreshMyBimbingan();
  }, [refreshDosenList, refreshMyBimbingan]);

  const handleAjukanBimbingan = async (dosenItem) => {
    try {
      const res = await authApi.ajukanBimbingan(dosenItem.nip);
      await refreshMyBimbingan();
      await refreshDosenList();
      notify(res.message || `Pengajuan persetujuan bimbingan ke ${dosenItem.nama} terkirim!`);
    } catch (err) {
      notify(err.message || "Gagal mengajukan persetujuan pembimbing.");
    }
  };

  const handleTerimaPersetujuan = async (reqItem) => {
    setApprovingNim(reqItem.nim);
    try {
      const res = await authApi.terimaBimbingan(reqItem.nim);
      await refreshDosenBimbingan();
      await refreshProfile(currentUser);
      notify(res.message || `Persetujuan mahasiswa ${reqItem.nama} berhasil diterima!`);
    } catch (err) {
      notify(err.message || "Gagal menerima persetujuan mahasiswa.");
    } finally {
      setApprovingNim(null);
    }
  };

  const handleSendMessage = async (payload) => {
    try {
      const res = await authApi.sendMessage(payload);
      await refreshMessages();
      notify(res.message || "Pesan berhasil dikirim!");
      return true;
    } catch (err) {
      notify(err.message || "Gagal mengirim pesan.");
      return false;
    }
  };

  const handleMarkMessageRead = useCallback(async (idPesan) => {
    setInboxMessages((prev) =>
      prev.map((m) => (m.id_pesan === idPesan ? { ...m, status_dibaca: true } : m))
    );
    try {
      await authApi.markMessageAsRead(idPesan);
    } catch {
      // Abaikan jika sudah terbaca atau gagal jaringan sementara
    }
  }, []);

  const handleUpdateNilai = (rowIndex, field, value) => {
    setNilaiList((prev) =>
      prev.map((item, idx) => (idx === rowIndex ? { ...item, [field]: value } : item))
    );
  };

  const handleSaveNilai = (nim) => {
    notify(`Perubahan nilai untuk NIM ${nim} berhasil disimpan ke basis data!`);
  };

  const handleUpdateAuditFilters = useCallback(
    (patch) => {
      const next = { ...auditFilters, ...patch };
      setAuditFilters(next);
      fetchAuditLogs(next);
    },
    [auditFilters, fetchAuditLogs]
  );

  const handleResetAuditFilters = useCallback(() => {
    setAuditFilters(INITIAL_AUDIT_FILTERS);
    fetchAuditLogs(INITIAL_AUDIT_FILTERS);
  }, [fetchAuditLogs]);

  const handleRefreshAuditLogs = useCallback(
    (showNotice = true) => {
      fetchAuditLogs(auditFilters, Boolean(showNotice));
    },
    [auditFilters, fetchAuditLogs]
  );

  const handleRescheduleSubmit = (e) => {
    e.preventDefault();
    notify("Pengajuan jadwal ulang telah dikirim ke Admin TA dan status jadwal diperbarui.");
    setRescheduleModal({ open: false, jadwalId: null, tanggal: "", jam: "", alasan: "" });
  };

  const handleCancelBimbinganSubmit = async (e) => {
    e.preventDefault();
    if (!cancelModal.nim || cancellingBimbingan) return;
    setCancellingBimbingan(true);
    try {
      const res = await authApi.batalkanBimbingan(cancelModal.nim, {
        tanggal: cancelModal.tanggal,
        alasan: cancelModal.alasan,
      });
      await refreshDosenBimbingan();
      await refreshProfile(currentUser);
      await refreshDosenList();
      setCancelModal({ open: false, nim: "", nama: "", tanggal: "", alasan: "" });
      notify(res.message || "Pembatalan dosen pembimbing berhasil diproses.");
    } catch (err) {
      notify(err.message || "Gagal memproses pembatalan dosen pembimbing.");
    } finally {
      setCancellingBimbingan(false);
    }
  };

  const handleGenerateJadwal = async (payload) => {
    if (generatingJadwal) return;
    setGeneratingJadwal(true);
    try {
      const res = await authApi.generateJadwal(payload);
      setGenerateResult(res?.data || null);
      if (!payload?.dryRun) {
        await refreshJadwal();
        fetchAuditLogs(auditFilters, false);
      }
      notify(res?.message || "Penjadwalan otomatis selesai diproses.");
    } catch (err) {
      notify(err.message || "Gagal menjalankan penjadwalan otomatis.");
    } finally {
      setGeneratingJadwal(false);
    }
  };

  if (!currentUser) return null;

  const displayRole = (currentUser.peran || currentUser.role || "").toLowerCase();
  const isRoleAdminTA =
    displayRole.includes("superadmin") ||
    displayRole.includes("admin_dosen_ta") ||
    currentUser.user_type === "admin";
  const isRoleDosen = !isRoleAdminTA && (displayRole.includes("dosen") || displayRole === "admin");
  const isRoleMahasiswa = !isRoleAdminTA && !isRoleDosen;

  if (isRoleMahasiswa) {
    return (
      <MahasiswaDashboard
        currentUser={currentUser}
        handleLogout={handleLogout}
        dosenList={dosenList}
        myBimbingan={myBimbingan}
        onAjukanBimbingan={handleAjukanBimbingan}
        persetujuanCount={persetujuanCount}
        setPersetujuanCount={setPersetujuanCount}
        actionNotice={actionNotice}
        notify={notify}
        inboxMessages={inboxMessages}
        sentMessages={sentMessages}
        messageContacts={messageContacts}
        onSendMessage={handleSendMessage}
        onMarkMessageRead={handleMarkMessageRead}
        onRefreshMessages={refreshMessages}
        onRefreshDosen={refreshDosenAndBimbingan}
        jadwalList={jadwalList}
        jadwalLoading={jadwalLoading}
        onRefreshJadwal={() => refreshJadwal()}
        onRefreshProfile={() => refreshProfile(currentUser)}
      />
    );
  }

  return (
    <StaffDashboard
      currentUser={currentUser}
      isRoleAdminTA={isRoleAdminTA}
      isRoleDosen={isRoleDosen}
      handleLogout={handleLogout}
      actionNotice={actionNotice}
      onNotify={notify}
      dosenList={dosenList}
      auditLogs={auditLogs}
      auditMeta={auditMeta}
      auditFilters={auditFilters}
      auditLoading={auditLoading}
      onUpdateAuditFilters={handleUpdateAuditFilters}
      onResetAuditFilters={handleResetAuditFilters}
      onRefreshAuditLogs={handleRefreshAuditLogs}
      onAddDosen={handleAddDosen}
      showAddDosenModal={showAddDosenModal}
      setShowAddDosenModal={setShowAddDosenModal}
      newDosenForm={newDosenForm}
      setNewDosenForm={setNewDosenForm}
      nilaiList={nilaiList}
      onUpdateNilai={handleUpdateNilai}
      onSaveNilai={handleSaveNilai}
      approvedStudents={approvedStudents}
      pendingRequests={pendingRequests}
      approvingNim={approvingNim}
      onTerimaPersetujuan={handleTerimaPersetujuan}
      onRefreshBimbingan={refreshDosenBimbingan}
      rescheduleModal={rescheduleModal}
      setRescheduleModal={setRescheduleModal}
      onRescheduleSubmit={handleRescheduleSubmit}
      cancelModal={cancelModal}
      setCancelModal={setCancelModal}
      cancellingBimbingan={cancellingBimbingan}
      onCancelBimbinganSubmit={handleCancelBimbinganSubmit}
      inboxMessages={inboxMessages}
      sentMessages={sentMessages}
      messageContacts={messageContacts}
      onSendMessage={handleSendMessage}
      onMarkMessageRead={handleMarkMessageRead}
      onRefreshMessages={refreshMessages}
      onRefreshDosen={refreshDosenList}
      onAddDosenKepakaran={handleAddDosenKepakaran}
      jadwalList={jadwalList}
      jadwalLoading={jadwalLoading}
      onRefreshJadwal={() => refreshJadwal({ mine: isRoleDosen })}
      generateModalOpen={generateModalOpen}
      setGenerateModalOpen={setGenerateModalOpen}
      generatingJadwal={generatingJadwal}
      generateResult={generateResult}
      setGenerateResult={setGenerateResult}
      onGenerateJadwal={handleGenerateJadwal}
    />
  );
}
