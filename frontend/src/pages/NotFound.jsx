import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="bg-soft-glow grid min-h-screen place-items-center px-4">
      <div className="auth-card text-center">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm text-slate-600">Alamat yang Anda buka belum tersedia.</p>
        <Link to="/" className="mt-6 inline-flex h-10 items-center rounded-xl brand-gradient btn-primary-shadow px-5 text-sm font-semibold text-white">
          Kembali ke Login
        </Link>
      </div>
    </div>
  );
}
