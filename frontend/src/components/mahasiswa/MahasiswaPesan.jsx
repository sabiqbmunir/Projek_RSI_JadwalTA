import { useEffect, useState } from "react";
import {
  Mail,
  Calendar,
  ChevronRight,
  Send,
  Inbox,
  RefreshCw,
  Reply,
  X,
  CheckCheck,
} from "lucide-react";

const ROLE_LABEL = {
  admin: "Admin TA",
  dosen: "Dosen",
  mahasiswa: "Mahasiswa",
};

function formatDateTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function MahasiswaPesan({
  inboxMessages = [],
  sentMessages = [],
  messageContacts = [],
  onSendMessage,
  onMarkMessageRead,
  onRefreshMessages,
}) {
  const [activeTab, setActiveTab] = useState("inbox"); // 'inbox' | 'sent'
  const [selectedId, setSelectedId] = useState(null);
  const [showCompose, setShowCompose] = useState(false);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({
    penerima_email: "",
    header: "",
    isi_pesan: "",
  });

  const currentList = activeTab === "inbox" ? inboxMessages : sentMessages;
  const unreadCount = inboxMessages.filter((m) => !m.status_dibaca).length;

  useEffect(() => {
    if (currentList.length === 0) {
      setSelectedId(null);
      return;
    }
    const stillExists = currentList.some((m) => m.id_pesan === selectedId);
    if (!stillExists) {
      const first = currentList[0];
      setSelectedId(first.id_pesan);
      if (activeTab === "inbox" && !first.status_dibaca && onMarkMessageRead) {
        onMarkMessageRead(first.id_pesan);
      }
    }
  }, [activeTab, currentList, selectedId, onMarkMessageRead]);

  const detail = currentList.find((m) => m.id_pesan === selectedId) || null;

  const handleSelectMessage = (msg) => {
    setSelectedId(msg.id_pesan);
    if (activeTab === "inbox" && !msg.status_dibaca && onMarkMessageRead) {
      onMarkMessageRead(msg.id_pesan);
    }
  };

  const handleOpenCompose = (prefillEmail = "", prefillSubject = "") => {
    setForm({
      penerima_email: prefillEmail,
      header: prefillSubject,
      isi_pesan: "",
    });
    setShowCompose(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!onSendMessage || sending) return;

    setSending(true);
    try {
      const ok = await onSendMessage(form);
      if (ok) {
        setShowCompose(false);
        setForm({ penerima_email: "", header: "", isi_pesan: "" });
        setActiveTab("sent");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="card-shadow flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white px-8 py-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Pesan & Notifikasi Email
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Berkirim pesan antar akun terdaftar di database sekaligus mengirim notifikasi email via SMTP.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onRefreshMessages && (
            <button
              type="button"
              onClick={onRefreshMessages}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
            >
              <RefreshCw size={14} />
              <span>Segarkan</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => handleOpenCompose()}
            className="inline-flex items-center gap-2 rounded-xl brand-gradient px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-600"
          >
            <Send size={14} />
            <span>Tulis Pesan</span>
          </button>
        </div>
      </div>

      {/* Tabs Inbox / Sent */}
      <div className="inline-flex gap-1.5 rounded-xl bg-slate-200/60 p-1.5 shadow-inner">
        <button
          type="button"
          onClick={() => setActiveTab("inbox")}
          className={`inline-flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold transition-colors ${
            activeTab === "inbox"
              ? "brand-gradient text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Inbox size={15} />
          <span>Kotak Masuk</span>
          {unreadCount > 0 && (
            <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
              {unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("sent")}
          className={`inline-flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold transition-colors ${
            activeTab === "sent"
              ? "brand-gradient text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Send size={15} />
          <span>Terkirim ({sentMessages.length})</span>
        </button>
      </div>

      {/* Message List & Detail */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        {/* Left List */}
        <div className="flex flex-col gap-3">
          {currentList.length === 0 ? (
            <div className="card-shadow flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white p-8 text-center">
              <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-sky-50 text-sky-500">
                <Mail size={22} />
              </div>
              <p className="text-sm font-bold text-slate-800">
                {activeTab === "inbox" ? "Kotak masuk masih kosong" : "Belum ada pesan terkirim"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Klik tombol &ldquo;Tulis Pesan&rdquo; untuk mengirim pesan ke pengguna lain.
              </p>
            </div>
          ) : (
            currentList.map((msg) => {
              const isSelected = selectedId === msg.id_pesan;
              const isUnread = activeTab === "inbox" && !msg.status_dibaca;
              const peerName = activeTab === "inbox" ? msg.pengirim_nama : msg.penerima_nama;
              const peerEmail = activeTab === "inbox" ? msg.pengirim_email : msg.penerima_email;
              const peerRole = activeTab === "inbox" ? msg.pengirim_role : msg.penerima_role;

              return (
                <button
                  key={msg.id_pesan}
                  type="button"
                  onClick={() => handleSelectMessage(msg)}
                  className={`card-shadow flex flex-col justify-center rounded-2xl border bg-white p-5 text-left transition-all hover:shadow-md ${
                    isSelected
                      ? "border-brand-500 bg-sky-50/20 ring-2 ring-brand-500/40"
                      : "border-slate-200/90 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                          isSelected ? "brand-gradient text-white" : "bg-sky-100 text-sky-600"
                        }`}
                      >
                        <Mail size={18} />
                        {isUnread && (
                          <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-rose-500" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="line-clamp-1 text-sm font-bold text-slate-900">
                          {msg.header}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-slate-600">
                          {activeTab === "inbox" ? "Dari: " : "Kepada: "}
                          <span className="font-semibold">{peerName}</span>{" "}
                          <span className="text-slate-400">
                            ({peerEmail}) · {ROLE_LABEL[peerRole] || peerRole}
                          </span>
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-slate-400">
                          <Calendar size={12} />
                          <span>{formatDateTime(msg.tanggal_kirim)}</span>
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      size={18}
                      className={`shrink-0 ${isSelected ? "text-brand-600" : "text-slate-300"}`}
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Detail Card */}
        <section className="card-shadow min-h-[380px] rounded-2xl border border-slate-200/90 bg-white p-8 shadow-xs">
          {detail ? (
            <>
              <div className="border-b border-slate-100 pb-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-block rounded-md bg-sky-100 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-sky-800">
                      {activeTab === "inbox" ? "Pesan Masuk" : "Pesan Terkirim"}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                        detail.status_dibaca
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      <CheckCheck size={12} />
                      <span>{detail.status_dibaca ? "Sudah dibaca" : "Belum dibaca"}</span>
                    </span>
                  </div>

                  {activeTab === "inbox" && detail.pengirim_email && (
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenCompose(
                          detail.pengirim_email,
                          detail.header.startsWith("Re:") ? detail.header : `Re: ${detail.header}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-100"
                    >
                      <Reply size={14} />
                      <span>Balas</span>
                    </button>
                  )}
                </div>

                <h2 className="text-xl font-bold leading-tight tracking-tight text-slate-900">
                  {detail.header}
                </h2>
                <div className="mt-3 space-y-1 text-xs text-slate-500">
                  <p>
                    <span className="font-semibold text-slate-700">Dari:</span>{" "}
                    {detail.pengirim_nama} ({detail.pengirim_email || detail.pengirim_id})
                  </p>
                  <p>
                    <span className="font-semibold text-slate-700">Kepada:</span>{" "}
                    {detail.penerima_nama} ({detail.penerima_email || detail.penerima_id})
                  </p>
                  <p>
                    <span className="font-semibold text-slate-700">Waktu:</span>{" "}
                    {formatDateTime(detail.tanggal_kirim)}
                  </p>
                </div>
              </div>

              <div className="pt-6 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                {detail.isi_pesan}
              </div>
            </>
          ) : (
            <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center text-slate-400">
              <Mail size={32} className="mb-2 text-slate-300" />
              <p className="text-sm font-medium">Pilih pesan untuk membaca isinya</p>
            </div>
          )}
        </section>
      </div>

      {/* Modal Tulis Pesan */}
      {showCompose && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Tulis Pesan & Kirim Email</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Pesan disimpan ke database dan diteruskan ke email penerima via SMTP.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCompose(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {messageContacts.length > 0 && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Pilih Penerima dari Database
                  </label>
                  <select
                    value={
                      messageContacts.some((c) => c.email === form.penerima_email)
                        ? form.penerima_email
                        : ""
                    }
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, penerima_email: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-brand-500"
                  >
                    <option value="">-- Pilih kontak terdaftar atau ketik email di bawah --</option>
                    {messageContacts.map((c) => (
                      <option key={`${c.role_type}-${c.user_id}`} value={c.email}>
                        [{ROLE_LABEL[c.role_type] || c.role_type}] {c.nama} ({c.email})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Email Tujuan
                </label>
                <input
                  type="email"
                  placeholder="contoh: dwi@gmail.com / fauzi@gmail.com"
                  value={form.penerima_email}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, penerima_email: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-sky-500/10"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Subjek Pesan
                </label>
                <input
                  type="text"
                  maxLength={150}
                  placeholder="Contoh: Konsultasi Bimbingan Tugas Akhir"
                  value={form.header}
                  onChange={(e) => setForm((prev) => ({ ...prev, header: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-sky-500/10"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Isi Pesan
                </label>
                <textarea
                  rows={5}
                  maxLength={5000}
                  placeholder="Tulis pesan Anda secara jelas..."
                  value={form.isi_pesan}
                  onChange={(e) => setForm((prev) => ({ ...prev, isi_pesan: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-sky-500/10"
                  required
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCompose(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center gap-2 rounded-xl brand-gradient px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-sky-600 disabled:bg-slate-300"
                >
                  <Send size={14} />
                  <span>{sending ? "Mengirim..." : "Kirim Pesan & Email"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
