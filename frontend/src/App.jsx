import { Navigate, Route, Routes } from "react-router-dom";
import Login from "./pages/Login.jsx";
import RegisterMahasiswa from "./pages/RegisterMahasiswa.jsx";
import RegisterDosen from "./pages/RegisterDosen.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import { PublicRouteGuard, ProtectedRouteGuard } from "./components/RouteGuards.jsx";

export default function App() {
  return (
    <Routes>
      {/* 1. Halaman Login (Publik) */}
      <Route
        path="/"
        element={
          <PublicRouteGuard>
            <Login />
          </PublicRouteGuard>
        }
      />
      <Route path="/login" element={<Navigate to="/" replace />} />

      {/* 2. Halaman Registrasi (Publik) */}
      <Route path="/register" element={<Navigate to="/register/mahasiswa" replace />} />
      <Route
        path="/register/mahasiswa"
        element={
          <PublicRouteGuard>
            <RegisterMahasiswa />
          </PublicRouteGuard>
        }
      />
      <Route
        path="/register/dosen"
        element={
          <PublicRouteGuard>
            <RegisterDosen />
          </PublicRouteGuard>
        }
      />

      {/* 3. Dashboard Mahasiswa (Terproteksi Login) */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRouteGuard>
            <Dashboard />
          </ProtectedRouteGuard>
        }
      />

      {/* Fallback ke halaman utama */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
