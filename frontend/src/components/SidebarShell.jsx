import { ChevronDown, LogOut } from "lucide-react";
import logoUns from "../assets/logo-uns.png";

/**
 * Kerangka sidebar bernuansa biru pastel (cerah namun kalem) yang dipakai bersama oleh
 * sidebar Mahasiswa dan Staf (Dosen/Admin TA). Seluruh warna teks diuji kontrasnya (>= 4.5:1).
 */
export function SidebarShell({ subtitle, children, onLogout }) {
  return (
    <aside className="sidebar-soft sticky top-0 flex h-screen w-[280px] shrink-0 flex-col text-slate-600">
      {/* Brand */}
      <div className="flex items-center gap-3 px-6 pb-4 pt-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white shadow-[0_6px_16px_-8px_rgba(29,95,214,0.45)] ring-1 ring-brand-100">
          <img src={logoUns} alt="Logo Universitas Sebelas Maret" className="size-9 object-contain" />
        </span>
        <div className="min-w-0">
          <span className="block text-[19px] font-extrabold leading-tight tracking-tight text-brand-900">Penjadwalan TA</span>
          <span className="mt-0.5 block text-[10.5px] font-semibold uppercase tracking-[0.14em] text-brand-600">
            {subtitle}
          </span>
        </div>
      </div>

      <div className="mx-6 h-px bg-linear-to-r from-brand-200/0 via-brand-200 to-brand-200/0" />

      {/* Navigasi */}
      <nav className="sidebar-scroll flex flex-1 flex-col gap-0.5 overflow-y-auto px-4 pb-3 pt-2">{children}</nav>

      {/* Logout */}
      <div className="border-t border-brand-100 px-4 pb-4 pt-3">
        <button
          type="button"
          onClick={onLogout}
          className="group flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-left text-[14px] font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700"
        >
          <LogOut size={18} strokeWidth={1.8} className="shrink-0 text-slate-500 transition-colors group-hover:text-red-600" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}

/** Judul kelompok menu */
export function SidebarSection({ label }) {
  return (
    <p className="px-3.5 pb-1 pt-3.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-600/90 first:pt-1">
      {label}
    </p>
  );
}

/** Item menu utama dengan penanda aktif berupa garis aksen di sisi kiri */
export function SidebarItem({ label, icon: Icon, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`relative flex w-full items-center gap-3 rounded-lg px-3.5 py-2 text-left text-[14px] transition-colors ${
        active
          ? "bg-white font-semibold text-brand-800 shadow-[0_1px_2px_rgba(29,95,214,0.08),0_6px_16px_-8px_rgba(29,95,214,0.35)] ring-1 ring-brand-100"
          : "font-medium text-slate-600 hover:bg-white/70 hover:text-brand-800"
      }`}
    >
      {active && (
        <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-linear-to-b from-brand-400 to-brand-600" />
      )}
      <Icon size={18} strokeWidth={1.8} className={`shrink-0 ${active ? "text-brand-600" : "text-slate-500"}`} />
      <span className="truncate">{label}</span>
    </button>
  );
}

/** Menu bertingkat (mis. Jadwal TA / Upload Berkas) */
export function SidebarGroup({ label, icon: Icon, open, onToggle, items, activeId, onSelect }) {
  const childActive = items.some((it) => it.id === activeId);
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-2 text-left text-[14px] transition-colors hover:bg-white/70 ${
          childActive ? "font-semibold text-brand-800" : "font-medium text-slate-600 hover:text-brand-800"
        }`}
      >
        <Icon size={18} strokeWidth={1.8} className={`shrink-0 ${childActive ? "text-brand-600" : "text-slate-500"}`} />
        <span className="flex-1 truncate">{label}</span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-slate-500 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <ul className="mb-1 ml-[25px] mt-0.5 flex flex-col gap-0.5 border-l border-brand-200/70 pl-3">
          {items.map((item) => {
            const active = activeId === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-md px-3 py-1.5 text-left text-[13.5px] transition-colors ${
                    active
                      ? "bg-white font-semibold text-brand-800 shadow-[0_4px_12px_-8px_rgba(29,95,214,0.4)] ring-1 ring-brand-100"
                      : "text-slate-600 hover:bg-white/70 hover:text-brand-800"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`size-1.5 shrink-0 rounded-full ${active ? "bg-brand-500 shadow-[0_0_0_3px_rgba(59,118,236,0.18)]" : "bg-slate-300"}`}
                  />
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
