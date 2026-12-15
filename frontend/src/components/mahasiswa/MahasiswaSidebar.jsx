import { useState } from "react";
import { User, Upload, CalendarDays, Clock, Paperclip, Mail } from "lucide-react";
import { SidebarShell, SidebarSection, SidebarItem, SidebarGroup } from "../SidebarShell";

const UPLOAD_SUBMENU = [
  { id: "upload_sempro", label: "Sempro" },
  { id: "upload_semhas", label: "Semhas" },
  { id: "upload_sidang", label: "Sidang TA" },
];

/**
 * Sidebar navigasi (tema navy) untuk akun Mahasiswa.
 */
export default function MahasiswaSidebar({ activeMenu, onSelect, onLogout }) {
  const [openUpload, setOpenUpload] = useState(true);

  const item = (id, label, Icon) => (
    <SidebarItem key={id} label={label} icon={Icon} active={activeMenu === id} onClick={() => onSelect(id)} />
  );

  return (
    <SidebarShell subtitle="Portal Mahasiswa" onLogout={onLogout}>
      <SidebarSection label="Umum" />
      {item("profil", "Profil", User)}

      <SidebarSection label="Tugas Akhir" />
      <SidebarGroup
        label="Upload Berkas"
        icon={Upload}
        open={openUpload}
        onToggle={() => setOpenUpload((v) => !v)}
        items={UPLOAD_SUBMENU}
        activeId={activeMenu}
        onSelect={onSelect}
      />
      {item("jadwal_ta", "Jadwal TA", CalendarDays)}
      {item("rekognisi_sidang", "Rekognisi Sidang TA", Clock)}
      {item("dosen_pembimbing", "Dosen Pembimbing", Paperclip)}

      <SidebarSection label="Komunikasi" />
      {item("pesan", "Pesan", Mail)}
    </SidebarShell>
  );
}
