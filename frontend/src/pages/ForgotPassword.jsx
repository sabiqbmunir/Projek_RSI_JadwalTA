import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ExternalLink, KeyRound, Mail } from "lucide-react";
import Button from "../components/Button.jsx";
import StatusMessage from "../components/StatusMessage.jsx";
import { PasswordInput } from "../components/FormControls.jsx";
import { authApi } from "../api/auth.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tokenFromUrl = searchParams.get("token") || "";
  const confirmedFromUrl = searchParams.get("confirmed") === "1";
  const emailFromUrl = searchParams.get("email") || "";
  const errorFromUrl = searchParams.get("error") || "";

  const [email, setEmail] = useState(emailFromUrl);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [tokenReady, setTokenReady] = useState(false);
  const [checkingToken, setCheckingToken] = useState(Boolean(tokenFromUrl && confirmedFromUrl));
  const [confirmUrlDev, setConfirmUrlDev] = useState("");
  const [status, setStatus] = useState(() =>
    errorFromUrl ? { loading: false, type: "error", text: errorFromUrl } : { loading: false, type: "", text: "" }
  );

  const redirectTimer = useRef();
  useEffect(() => () => clearTimeout(redirectTimer.current), []);

  useEffect(() => {
    if (errorFromUrl) {
      setStatus({ loading: false, type: "error", text: errorFromUrl });
    }
  }, [errorFromUrl]);

  useEffect(() => {
    if (!tokenFromUrl || !confirmedFromUrl) {
      setTokenReady(false);
      setCheckingToken(false);
      return;
    }

    let cancelled = false;
    setCheckingToken(true);
    authApi
      .verifyResetToken(tokenFromUrl)
      .then((res) => {
        if (cancelled) return;
        setTokenReady(true);
        if (res?.data?.email) setEmail(res.data.email);
        setStatus({
          loading: false,
          type: "success",
          text: `Konfirmasi berhasil untuk ${res?.data?.email || emailFromUrl}. Kata sandi lama telah dihapus — silakan masukkan kata sandi baru.`,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setTokenReady(false);
        setStatus({
          loading: false,
          type: "error",
          text: err.message || "Tautan konfirmasi tidak valid atau sudah kedaluwarsa.",
        });
      })
      .finally(() => {
        if (!cancelled) setCheckingToken(false);
      });

    return () => {
      cancelled = true;
    };
  }, [confirmedFromUrl, emailFromUrl, tokenFromUrl]);

  const handleRequestReset = async (event) => {
    event.preventDefault();
    setConfirmUrlDev("");

    const trimmed = email.trim();
    if (!trimmed) {
      setStatus({ loading: false, type: "error", text: "Email wajib diisi." });
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setStatus({ loading: false, type: "error", text: "Format email tidak valid." });
      return;
    }

    setStatus({ loading: true, type: "", text: "" });
    try {
      const res = await authApi.forgotPassword(trimmed);
      setConfirmUrlDev(res?.data?.confirm_url_dev || "");
      setStatus({
        loading: false,
        type: "success",
        text: res.message || `Pesan konfirmasi telah dikirim ke ${trimmed}.`,
      });
    } catch (err) {
      setStatus({
        loading: false,
        type: "error",
        text: err.message || "Email tidak valid atau tidak terdaftar dalam database.",
      });
    }
  };

  const handleCompleteReset = async (event) => {
    event.preventDefault();

    if (!newPassword || newPassword.length < 8) {
      setStatus({ loading: false, type: "error", text: "Kata sandi baru minimal 8 karakter." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatus({ loading: false, type: "error", text: "Konfirmasi kata sandi baru tidak cocok." });
      return;
    }

    setStatus({ loading: true, type: "", text: "" });
    try {
      const res = await authApi.completeResetPassword({
        token: tokenFromUrl,
        password: newPassword,
      });
      setStatus({
        loading: false,
        type: "success",
        text: res.message || "Kata sandi baru berhasil disimpan. Mengalihkan ke halaman login...",
      });
      redirectTimer.current = setTimeout(() => navigate("/"), 1500);
    } catch (err) {
      setStatus({
        loading: false,
        type: "error",
        text: err.message || "Gagal menyimpan kata sandi baru.",
      });
    }
  };

  const handleBackToEmailStep = () => {
    setSearchParams({});
    setTokenReady(false);
    setNewPassword("");
    setConfirmPassword("");
    setStatus({ loading: false, type: "", text: "" });
  };

  const isResetStep = Boolean(tokenFromUrl && confirmedFromUrl && tokenReady);

  return (
    <div className="auth-page">
      <header className="auth-navbar">
        <Link to="/" className="text-[13px] font-medium text-slate-600 transition hover:text-sky-600">
          Login
        </Link>
        <Link
          to="/register/mahasiswa"
          className="inline-flex h-7 items-center rounded-lg bg-sky-600 px-4 text-[13px] font-semibold text-white transition hover:bg-sky-700"
        >
          Register
        </Link>
      </header>

      <main className="auth-main">
        <section className="auth-card">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-sky-50 text-sky-600">
            {isResetStep ? <KeyRound size={22} aria-hidden="true" /> : <Mail size={22} aria-hidden="true" />}
          </div>
          <h1 className="text-center text-2xl font-bold tracking-tight">
            {isResetStep ? "Buat Kata Sandi Baru" : "Lupa Kata Sandi?"}
          </h1>
          <p className="mt-2 mb-7 text-center text-[13px] leading-6 text-slate-600">
            {isResetStep
              ? "Konfirmasi email berhasil dan kata sandi lama telah dihapus. Masukkan kata sandi baru Anda."
              : "Masukkan email terdaftar Anda. Backend akan memverifikasi database dan mengirim pesan konfirmasi."}
          </p>

          {checkingToken ? (
            <p className="py-6 text-center text-xs font-medium text-slate-500">
              Memverifikasi token konfirmasi...
            </p>
          ) : isResetStep ? (
            <form onSubmit={handleCompleteReset} noValidate>
              <div className="mb-4">
                <label htmlFor="confirmed-email" className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-800">
                  Email Terkonfirmasi
                </label>
                <input
                  id="confirmed-email"
                  type="email"
                  value={email}
                  readOnly
                  className="h-[46px] w-full rounded-xl border border-slate-200 bg-slate-100 px-4 text-sm text-slate-600 outline-none"
                />
              </div>

              <div className="mb-4">
                <label htmlFor="new-password" className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-800">
                  Kata Sandi Baru
                </label>
                <PasswordInput
                  id="new-password"
                  placeholder="Minimal 8 karakter"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>

              <div className="mb-2">
                <label htmlFor="confirm-password" className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-800">
                  Konfirmasi Kata Sandi Baru
                </label>
                <PasswordInput
                  id="confirm-password"
                  placeholder="Ulangi kata sandi baru"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                loading={status.loading}
                icon={CheckCircle2}
                className="mt-5 h-11 w-full bg-sky-600 text-sm font-semibold text-white shadow-lg shadow-sky-600/20 hover:bg-sky-700"
              >
                Simpan Kata Sandi Baru
              </Button>

              <StatusMessage status={status} className="mt-4" />

              <button
                type="button"
                onClick={handleBackToEmailStep}
                className="mt-4 w-full text-center text-xs font-medium text-slate-500 hover:text-sky-700 hover:underline"
              >
                Gunakan email lain
              </button>
            </form>
          ) : (
            <form onSubmit={handleRequestReset} noValidate>
              <label htmlFor="reset-email" className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-800">
                Email
              </label>
              <input
                id="reset-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="nama@student.uns.ac.id"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-[46px] w-full rounded-xl border border-slate-300 bg-slate-50 px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:ring-4 focus:ring-sky-600/15"
              />

              <Button
                type="submit"
                loading={status.loading}
                icon={Mail}
                className="mt-6 h-11 w-full bg-sky-600 text-sm font-semibold text-white shadow-lg shadow-sky-600/20 hover:bg-sky-700"
              >
                Kirim Konfirmasi
              </Button>

              <StatusMessage status={status} className="mt-4" />

              {confirmUrlDev && (
                <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-4 text-center">
                  <p className="mb-2.5 text-xs font-medium text-sky-900">
                    Simulasi Pesan Konfirmasi (SMTP lokal belum dikonfigurasi):
                  </p>
                  <a
                    href={confirmUrlDev}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-sky-700"
                  >
                    <span>Konfirmasi Reset Password</span>
                    <ExternalLink size={13} />
                  </a>
                </div>
              )}
            </form>
          )}

          <Link to="/" className="mt-6 inline-flex w-full items-center justify-center gap-2 text-xs font-semibold text-sky-700 hover:underline">
            <ArrowLeft size={14} /> Kembali ke Login
          </Link>
        </section>
      </main>

      <footer className="auth-footer" />
    </div>
  );
}
