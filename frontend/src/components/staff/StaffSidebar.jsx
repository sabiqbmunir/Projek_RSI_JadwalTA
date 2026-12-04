import { useState } from "react";
import {
  GraduationCap,
  User,
  CalendarDays,
  Users,
  Award,
  ClipboardList,
  Shield,
  Mail,
  FolderOpen,
  LogOut,
  ChevronUp,
  ChevronDown,
} from "lucide-react";

const JADWAL_SUBMENU = [
  { id: "jadwal_sempro", label: "Jadwal Sempro" },
  { id: "jadwal_semhas", label: "Jadwal Semhas" },
  { id: "jadwal_sidang_akhir", label: "Jadwal Sidang Akhir" },
];

/**
 * Sidebar navigasi modern (tema terang) untuk akun Dosen dan Admin Divisi TA.
 */
export default function StaffSidebar({
  isRoleAdminTA,
  isRoleDosen,
  activeMenu,
  onSelect,
  onLogout,
}) {
  const [openJadwal, setOpenJadwal] = useState(true);
  const isJadwalAdminActive = activeMenu.startsWith("jadwal_") && isRoleAdminTA;

  const navItemClass = (isActive) =>
    `flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium transition-colors ${
      isActive
        ? "bg-[#45cbf2] font-semibold text-white shadow-sm"
        : "text-slate-600 hover:bg-slate-100"
    }`;

  const iconClass = (isActive) =>
    isActive ? "shrink-0 text-white" : "shrink-0 text-slate-500";

  const renderMenuItem = (id, label, Icon) => (
    <button
      key={id}
      type="button"
      onClick={() => onSelect(id)}
      className={navItemClass(activeMenu === id)}
    >
      <Icon size={19} strokeWidth={1.8} className={iconClass(activeMenu === id)} />
      <span>{label}</span>
    </button>
  );

  return (
    <aside className="sticky top-0 flex h-screen w-[280px] shrink-0 flex-col border-r border-slate-100 bg-white px-5 pb-6 pt-7 shadow-xs">
      {/* Brand Logo */}
      <div className="mb-8 flex items-center gap-3 px-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-sky-100 text-sky-600 shadow-xs">
          <GraduationCap size={22} />
        </div>
        <div className="min-w-0">
          <span className="block text-[21px] font-extrabold tracking-tight text-[#1e3a8a]">
            Penjadwalan TA
          </span>
          <span className="block text-[11px] font-semibold text-sky-600">
            {isRoleAdminTA ? "Admin Divisi TA" : "Dosen Pembimbing"}
          </span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto pr-1">
        {/* Profil */}
        <button
          type="button"
          onClick={() => onSelect("profil")}
          className={navItemClass(activeMenu === "profil")}
        >
          <User size={19} strokeWidth={1.8} className={iconClass(activeMenu === "profil")} />
          <span>Profil</span>
        </button>

        {/* Menu Admin Divisi TA */}
        {isRoleAdminTA && (
          <>
            <div>
              <button
                type="button"
                onClick={() => setOpenJadwal((v) => !v)}
                aria-expanded={openJadwal}
                className={`flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium transition-colors ${
                  isJadwalAdminActive
                    ? "font-semibold text-sky-700"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <CalendarDays
                  size={19}
                  strokeWidth={1.8}
                  className={isJadwalAdminActive ? "shrink-0 text-sky-600" : "shrink-0 text-slate-500"}
                />
                <span className="flex-1">Jadwal TA</span>
                {openJadwal ? (
                  <ChevronUp size={17} className="text-slate-400" />
                ) : (
                  <ChevronDown size={17} className="text-slate-400" />
                )}
              </button>

              {openJadwal && (
                <ul className="ml-5 mt-1 flex flex-col gap-1 border-l border-slate-200 pl-3">
                  {JADWAL_SUBMENU.map((item) => {
                    const active = activeMenu === item.id;
                    const renderMenuItem = (id, label, Icon) => (
    <button
      key={id}
      type="button"
      onClick={() => onSelect(id)}
      className={navItemClass(activeMenu === id)}
    >
      <Icon size={19} strokeWidth={1.8} className={iconClass(activeMenu === id)} />
      <span>{label}</span>
    </button>
  );

  return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => onSelect(item.id)}
                          className={`w-full rounded-lg px-4 py-2 text-left text-sm transition-colors ${
                            active
                              ? "bg-[#2f9fe8] font-semibold text-white shadow-xs"
                              : "text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {item.label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {renderMenuItem("dosen_pembimbing", "Dosen Pembimbing", Users)}
            {renderMenuItem("dokumen_mahasiswa", "Berkas Mahasiswa", FolderOpen)}
            {renderMenuItem("daftar_nilai", "Daftar Nilai & Kelulusan", ClipboardList)}
            {renderMenuItem("input_nilai", "Input Nilai", Award)}
            {renderMenuItem("audit_log", "Riwayat Audit Log", Shield)}
          </>
        )}

        {/* Menu Dosen Pembimbing */}
        {isRoleDosen && (
          <>
            {renderMenuItem("jadwal_ta_dosen", "Jadwal TA", CalendarDays)}
            {renderMenuItem("mahasiswa_bimbingan", "Mahasiswa Bimbingan", Users)}
            {renderMenuItem("dokumen_mahasiswa", "Berkas Mahasiswa", FolderOpen)}
            {renderMenuItem("input_nilai", "Input Nilai", Award)}
          </>
        )}

        {/* Pesan */}
        {renderMenuItem("pesan", "Pesan", Mail)}
      </nav>

      {/* Logout button */}
      <div className="border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600"
        >
          <LogOut size={19} strokeWidth={1.8} className="text-slate-400" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}
