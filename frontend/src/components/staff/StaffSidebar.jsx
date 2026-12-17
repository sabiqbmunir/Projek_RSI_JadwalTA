import { useState } from "react";
import {
  User,
  CalendarDays,
  CalendarClock,
  Users,
  Award,
  ClipboardList,
  Shield,
  Mail,
  FolderOpen,
  SlidersHorizontal,
  Building2,
  CalendarSync,
} from "lucide-react";
import { SidebarShell, SidebarSection, SidebarItem, SidebarGroup } from "../SidebarShell";

const JADWAL_SUBMENU = [
  { id: "jadwal_sempro", label: "Jadwal Sempro" },
  { id: "jadwal_semhas", label: "Jadwal Semhas" },
  { id: "jadwal_sidang_akhir", label: "Jadwal Sidang Akhir" },
];

/**
 * Sidebar navigasi (tema navy) untuk akun Dosen dan Admin Divisi TA.
 */
export default function StaffSidebar({ isRoleAdminTA, isRoleDosen, activeMenu, onSelect, onLogout }) {
  const [openJadwal, setOpenJadwal] = useState(true);

  const item = (id, label, Icon) => (
    <SidebarItem key={id} label={label} icon={Icon} active={activeMenu === id} onClick={() => onSelect(id)} />
  );

  return (
    <SidebarShell subtitle={isRoleAdminTA ? "Admin Divisi TA" : "Dosen Pembimbing"} onLogout={onLogout}>
      <SidebarSection label="Umum" />
      {item("profil", "Profil", User)}

      {isRoleAdminTA && (
        <>
          <SidebarSection label="Penjadwalan" />
          <SidebarGroup
            label="Jadwal TA"
            icon={CalendarDays}
            open={openJadwal}
            onToggle={() => setOpenJadwal((v) => !v)}
            items={JADWAL_SUBMENU}
            activeId={activeMenu}
            onSelect={onSelect}
          />
          {item("perubahan_jadwal", "Perubahan Jadwal", CalendarSync)}
          {item("jadwal_rekognisi", "Jadwal Rekognisi", CalendarClock)}
          {item("constraint_dosen", "Constraint Jadwal Dosen", SlidersHorizontal)}
          {item("sync_google_sheets", "Jadwal Ruangan", Building2)}

          <SidebarSection label="Akademik" />
          {item("dosen_pembimbing", "Dosen Pembimbing", Users)}
          {item("dokumen_mahasiswa", "Berkas Mahasiswa", FolderOpen)}
          {item("daftar_nilai", "Daftar Nilai & Kelulusan", ClipboardList)}
          {item("input_nilai", "Input Nilai", Award)}

          <SidebarSection label="Sistem" />
          {item("audit_log", "Riwayat Audit Log", Shield)}
        </>
      )}

      {isRoleDosen && (
        <>
          <SidebarSection label="Bimbingan" />
          {item("jadwal_ta_dosen", "Jadwal TA", CalendarDays)}
          {item("penilaian_rekognisi", "Penilaian Rekognisi", CalendarClock)}
          {item("mahasiswa_bimbingan", "Mahasiswa Bimbingan", Users)}
          {item("kepakaran_skripsi", "Kepakaran Skripsi", ClipboardList)}
          {item("input_nilai", "Input Nilai", Award)}
        </>
      )}

      {!isRoleAdminTA && <SidebarSection label="Komunikasi" />}
      {item("pesan", "Pesan", Mail)}
    </SidebarShell>
  );
}
