import { useState } from "react";
import {
  GraduationCap,
  User,
  Upload,
  CalendarDays,
  Clock,
  Paperclip,
  Mail,
  LogOut,
  ChevronUp,
  ChevronDown,
} from "lucide-react";

const UPLOAD_SUBMENU = [
  { id: "upload_sempro", label: "Sempro" },
  { id: "upload_semhas", label: "Semhas" },
  { id: "upload_sidang", label: "Sidang TA" },
];

const REKOGNISI_SUBMENU = [
  { id: "rekognisi_semhas", label: "Semhas" },
  { id: "rekognisi_sidang", label: "Sidang TA" },
];

export default function MahasiswaSidebar({ activeMenu, onSelect, onLogout }) {
  const [openUpload, setOpenUpload] = useState(true);
  const [openRekognisi, setOpenRekognisi] = useState(false);

  const isUploadActive = activeMenu.startsWith("upload");
  const isRekognisiActive = activeMenu.startsWith("rekognisi");

  return (
    <aside className="sticky top-0 flex h-screen w-[280px] shrink-0 flex-col border-r border-slate-100 bg-white px-5 pb-6 pt-7 shadow-xs">
      {/* Brand Logo */}
      <div className="mb-8 flex items-center gap-3 px-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-sky-100 text-sky-600 shadow-xs">
          <GraduationCap size={22} />
        </div>
        <span className="text-[21px] font-extrabold tracking-tight text-[#1e3a8a]">
          Penjadwalan TA
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto pr-1">
        {/* Profil */}
        <button
          onClick={() => onSelect("profil")}
          className={`flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium transition-colors ${
            activeMenu === "profil"
              ? "bg-[#45cbf2] font-semibold text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <User size={19} strokeWidth={1.8} className={activeMenu === "profil" ? "text-white" : "text-slate-500"} />
          <span>Profil</span>
        </button>

        {/* Upload Berkas (collapsible) */}
        <div>
          <button
            onClick={() => setOpenUpload((v) => !v)}
            aria-expanded={openUpload}
            className={`flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium transition-colors ${
              isUploadActive
                ? "font-semibold text-sky-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Upload size={19} strokeWidth={1.8} className={isUploadActive ? "text-sky-600" : "text-slate-500"} />
            <span className="flex-1">Upload Berkas</span>
            {openUpload ? (
              <ChevronUp size={17} className="text-slate-400" />
            ) : (
              <ChevronDown size={17} className="text-slate-400" />
            )}
          </button>

          {openUpload && (
            <ul className="ml-5 mt-1 flex flex-col gap-1 border-l border-slate-200 pl-3">
              {UPLOAD_SUBMENU.map((item) => {
                const active = activeMenu === item.id;
                return (
                  <li key={item.id}>
                    <button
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

        {/* Jadwal TA */}
        <button
          onClick={() => onSelect("jadwal_ta")}
          className={`flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium transition-colors ${
            activeMenu === "jadwal_ta"
              ? "bg-[#45cbf2] font-semibold text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <CalendarDays size={19} strokeWidth={1.8} className={activeMenu === "jadwal_ta" ? "text-white" : "text-slate-500"} />
          <span>Jadwal TA</span>
        </button>

        {/* Rekognisi (collapsible) */}
        <div>
          <button
            onClick={() => setOpenRekognisi((v) => !v)}
            aria-expanded={openRekognisi}
            className={`flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium transition-colors ${
              isRekognisiActive
                ? "font-semibold text-sky-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Clock size={19} strokeWidth={1.8} className={isRekognisiActive ? "text-sky-600" : "text-slate-500"} />
            <span className="flex-1">Rekognisi</span>
            {openRekognisi ? (
              <ChevronUp size={17} className="text-slate-400" />
            ) : (
              <ChevronDown size={17} className="text-slate-400" />
            )}
          </button>

          {openRekognisi && (
            <ul className="ml-5 mt-1 flex flex-col gap-1 border-l border-slate-200 pl-3">
              {REKOGNISI_SUBMENU.map((item) => {
                const active = activeMenu === item.id;
                return (
                  <li key={item.id}>
                    <button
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

        {/* Dosen Pembimbing */}
        <button
          onClick={() => onSelect("dosen_pembimbing")}
          className={`flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium transition-colors ${
            activeMenu === "dosen_pembimbing"
              ? "bg-[#45cbf2] font-semibold text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Paperclip size={19} strokeWidth={1.8} className={activeMenu === "dosen_pembimbing" ? "text-white" : "text-slate-500"} />
          <span>Dosen Pembimbing</span>
        </button>

        {/* Pesan */}
        <button
          onClick={() => onSelect("pesan")}
          className={`flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium transition-colors ${
            activeMenu === "pesan"
              ? "bg-[#45cbf2] font-semibold text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Mail size={19} strokeWidth={1.8} className={activeMenu === "pesan" ? "text-white" : "text-slate-500"} />
          <span>Pesan</span>
        </button>
      </nav>

      {/* Logout button */}
      <div className="border-t border-slate-100 pt-4">
        <button
          onClick={onLogout}
          className="flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600"
        >
          <LogOut size={19} strokeWidth={1.8} className="text-slate-400 group-hover:text-red-600" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}
