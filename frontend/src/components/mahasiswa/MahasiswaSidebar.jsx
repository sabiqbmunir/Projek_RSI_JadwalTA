import {
  GraduationCap,
  User,
  Upload,
  CalendarDays,
  Clock,
  Paperclip,
  Mail,
  LogOut,
} from "lucide-react";

export default function MahasiswaSidebar({ onLogout }) {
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

      {/* Navigation Menu */}
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto pr-1">
        {/* 1. Profil (Satu-satunya menu aktif) */}
        <button
          type="button"
          className="flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-semibold transition-colors bg-[#45cbf2] text-white shadow-sm cursor-default"
        >
          <User size={19} strokeWidth={1.8} className="text-white" />
          <span>Profil Mahasiswa</span>
        </button>

        {/* Menu lain di sidebar dinonaktifkan (tidak bisa menampilkan dashboard lain) */}
        <div
          title="Fitur ini dinonaktifkan sesuai spesifikasi"
          className="flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium text-slate-300 cursor-not-allowed select-none"
        >
          <Upload size={19} strokeWidth={1.8} className="text-slate-300" />
          <span>Upload Berkas</span>
        </div>

        <div
          title="Fitur ini dinonaktifkan sesuai spesifikasi"
          className="flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium text-slate-300 cursor-not-allowed select-none"
        >
          <CalendarDays size={19} strokeWidth={1.8} className="text-slate-300" />
          <span>Jadwal TA</span>
        </div>

        <div
          title="Fitur ini dinonaktifkan sesuai spesifikasi"
          className="flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium text-slate-300 cursor-not-allowed select-none"
        >
          <Clock size={19} strokeWidth={1.8} className="text-slate-300" />
          <span>Rekognisi</span>
        </div>

        <div
          title="Fitur ini dinonaktifkan sesuai spesifikasi"
          className="flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium text-slate-300 cursor-not-allowed select-none"
        >
          <Paperclip size={19} strokeWidth={1.8} className="text-slate-300" />
          <span>Dosen Pembimbing</span>
        </div>

        <div
          title="Fitur ini dinonaktifkan sesuai spesifikasi"
          className="flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium text-slate-300 cursor-not-allowed select-none"
        >
          <Mail size={19} strokeWidth={1.8} className="text-slate-300" />
          <span>Pesan</span>
        </div>
      </nav>

      {/* Logout Button */}
      <div className="border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-4 rounded-xl px-4 py-2.5 text-left text-[15px] font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600"
        >
          <LogOut size={19} strokeWidth={1.8} className="text-slate-400 group-hover:text-red-600" />
          <span>Keluar Akun</span>
        </button>
      </div>
    </aside>
  );
}
