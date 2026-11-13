import { Navigate } from "react-router-dom";
import { tokenStorage } from "../api/auth.js";

/**
 * Route Guard untuk halaman publik (Login & Register).
 * Jika pengguna sudah terautentikasi (memiliki token & user), otomatis arahkan ke /dashboard.
 */
export function PublicRouteGuard({ children }) {
  const token = tokenStorage.getToken();
  const user = tokenStorage.getUser();

  if (token && user) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

/**
 * Route Guard untuk Dashboard.
 * Memastikan pengguna sudah login sebelum mengakses Dashboard.
 * Tidak menampilkan notifikasi atau pemblokiran RBAC di antarmuka pengguna.
 */
export function ProtectedRouteGuard({ children }) {
  const token = tokenStorage.getToken();
  const user = tokenStorage.getUser();

  if (!token || !user) {
    return <Navigate to="/" replace />;
  }

  return children;
}

// Kompatibilitas jika diimpor dengan nama MahasiswaRouteGuard
export const MahasiswaRouteGuard = ProtectedRouteGuard;
