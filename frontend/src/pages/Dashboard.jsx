import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { authApi, tokenStorage } from "../api/auth.js";
import MahasiswaSidebar from "../components/mahasiswa/MahasiswaSidebar.jsx";
import MahasiswaTopbar from "../components/mahasiswa/MahasiswaTopbar.jsx";
import MahasiswaProfil from "../components/mahasiswa/MahasiswaProfil.jsx";

export default function Dashboard() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(null);
  const [actionNotice, setActionNotice] = useState(null);

  useEffect(() => {
    const user = tokenStorage.getUser();
    const token = tokenStorage.getToken();

    if (!token || !user) {
      navigate("/");
      return;
    }

    setCurrentUser(user);

    // Ambil data profil terbaru dari basis data backend
    authApi.getProfile()
      .then((res) => {
        if (res.data) {
          setCurrentUser((prev) => ({ ...prev, ...res.data }));
          tokenStorage.setUser({ ...user, ...res.data });
        }
      })
      .catch(() => {
        // Fallback memakai data tersimpan
      });
  }, [navigate]);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      tokenStorage.clear();
    }
    navigate("/");
  };

  if (!currentUser) return null;

  return (
    <div className="flex min-h-screen bg-[#eff3f8] font-sans text-slate-800">
      {/* Sidebar Mahasiswa (Hanya menampilkan Profil Mahasiswa, menu lain dinonaktifkan) */}
      <MahasiswaSidebar onLogout={handleLogout} />

      {/* Main Content Area (Hanya Menampilkan Profil Mahasiswa) */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <main className="min-w-0 flex-1 p-8 pt-6">
          <MahasiswaTopbar currentUser={currentUser} actionNotice={actionNotice} />
          <div className="mt-7">
            <MahasiswaProfil currentUser={currentUser} />
          </div>
        </main>
      </div>
    </div>
  );
}
