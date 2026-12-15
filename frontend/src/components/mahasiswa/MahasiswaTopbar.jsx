import { useEffect, useRef, useState } from "react";
import { Bell, CheckCircle, Mail, ArrowRight } from "lucide-react";

export default function MahasiswaTopbar({
  currentUser,
  actionNotice,
  inboxMessages = [],
  onMarkMessageRead,
  onOpenPesan,
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const dropdownRef = useRef(null);

  const initial = currentUser?.nama ? currentUser.nama.charAt(0).toUpperCase() : "U";
  const unreadMessages = inboxMessages.filter((msg) => !msg.status_dibaca);
  const unreadCount = unreadMessages.length;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleNotificationClick = (msg) => {
    if (!msg.status_dibaca && onMarkMessageRead) {
      onMarkMessageRead(msg.id_pesan);
    }
    setNotifOpen(false);
    if (onOpenPesan) {
      onOpenPesan();
    }
  };

  return (
    <header className="card-shadow flex h-[54px] items-center justify-between gap-6 rounded-xl border border-white/60 bg-white/85 px-6 backdrop-blur-md">
      {/* Toast Notice */}
      <div className="flex-1">
        {actionNotice ? (
          <div className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200 animate-fade-in">
            <CheckCircle size={14} />
            <span>{actionNotice}</span>
          </div>
        ) : (
          <div className="hidden sm:block text-xs text-slate-400">
            Sistem Informasi Penjadwalan Tugas Akhir — Universitas Sebelas Maret
          </div>
        )}
      </div>

      <div className="flex items-center gap-5">
        {/* Bell Notification + Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            aria-label="Notifikasi"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <Bell size={19} strokeWidth={1.8} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75"></span>
                <span className="relative inline-flex h-2 w-2 rounded-full bg-sky-500"></span>
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3">
                <span className="text-xs font-bold text-slate-800">Notifikasi &amp; Pesan</span>
                <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                  {unreadCount} baru
                </span>
              </div>

              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                {inboxMessages.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-400">
                    Belum ada notifikasi pesan masuk.
                  </div>
                ) : (
                  inboxMessages.slice(0, 5).map((msg) => (
                    <button
                      key={msg.id_pesan}
                      type="button"
                      onClick={() => handleNotificationClick(msg)}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${
                        !msg.status_dibaca ? "bg-sky-50/40" : ""
                      }`}
                    >
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-100 text-brand-600">
                        <Mail size={13} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-slate-800">
                            {msg.nama_pengirim || msg.pengirim_email || "Sistem TA"}
                          </p>
                          {!msg.status_dibaca && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-sky-500" />
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                          {msg.subjek ? `${msg.subjek}: ` : ""}
                          {msg.isi_pesan}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>

              {onOpenPesan && (
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    onOpenPesan();
                  }}
                  className="flex w-full items-center justify-center gap-1.5 border-t border-slate-100 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-brand-600 transition hover:bg-sky-50"
                >
                  <span>Lihat Semua Pesan</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </div>
          )}
        </div>

        {/* User Pill */}
        <div className="flex items-center gap-3">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-full brand-gradient text-sm font-bold text-white shadow-xs">
            {initial}
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500" />
          </div>
          <div className="flex flex-col text-left">
            <span className="text-[14px] font-semibold text-slate-800 leading-tight">
              {currentUser?.nama || "User"}
            </span>
            <span className="text-[11px] text-slate-400 leading-none">
              {currentUser?.nim || (currentUser?.nip ? `NIP. ${currentUser.nip}` : currentUser?.peran || currentUser?.role || "Mahasiswa")}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}