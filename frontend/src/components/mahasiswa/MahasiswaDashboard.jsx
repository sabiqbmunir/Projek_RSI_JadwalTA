import { useState } from "react";
import MahasiswaSidebar from "./MahasiswaSidebar.jsx";
import MahasiswaTopbar from "./MahasiswaTopbar.jsx";
import MahasiswaProfil from "./MahasiswaProfil.jsx";
import MahasiswaUploadBerkas from "./MahasiswaUploadBerkas.jsx";
import MahasiswaJadwalTA from "./MahasiswaJadwalTA.jsx";
import MahasiswaRekognisi from "./MahasiswaRekognisi.jsx";
import MahasiswaDosenPembimbing from "./MahasiswaDosenPembimbing.jsx";
import MahasiswaPesan from "./MahasiswaPesan.jsx";

export default function MahasiswaDashboard({
  currentUser,
  handleLogout,
  dosenList,
  myBimbingan = [],
  onAjukanBimbingan,
  persetujuanCount,
  setPersetujuanCount,
  actionNotice,
  notify,
  inboxMessages = [],
  sentMessages = [],
  messageContacts = [],
  onSendMessage,
  onMarkMessageRead,
  onRefreshMessages,
  onRefreshDosen,
  jadwalList = [],
  jadwalLoading = false,
  onRefreshJadwal,
  onRefreshProfile,
}) {
  const [activeMenu, setActiveMenu] = useState("profil");

  const handleSelectMenu = (menuId) => {
    setActiveMenu(menuId);
    if (menuId === "profil" && onRefreshProfile) {
      onRefreshProfile();
    } else if (menuId === "pesan" && onRefreshMessages) {
      onRefreshMessages();
    } else if (menuId === "dosen_pembimbing" && onRefreshDosen) {
      onRefreshDosen();
    } else if (menuId === "jadwal_ta" && onRefreshJadwal) {
      onRefreshJadwal();
    }
  };

  const renderContent = () => {
    switch (activeMenu) {
      case "profil":
        return <MahasiswaProfil currentUser={currentUser} onRefreshProfile={onRefreshProfile} />;
      case "upload_sempro":
        return <MahasiswaUploadBerkas type="sempro" onNotify={notify} />;
      case "upload_semhas":
        return <MahasiswaUploadBerkas type="semhas" onNotify={notify} />;
      case "upload_sidang":
        return <MahasiswaUploadBerkas type="sidang" onNotify={notify} />;
      case "jadwal_ta":
        return <MahasiswaJadwalTA jadwalList={jadwalList} jadwalLoading={jadwalLoading} />;
      case "rekognisi_sidang":
        return <MahasiswaRekognisi onNotify={notify} />;
      case "dosen_pembimbing":
        return (
          <MahasiswaDosenPembimbing
            dosenList={dosenList}
            myBimbingan={myBimbingan}
            onAjukanBimbingan={onAjukanBimbingan}
            persetujuanCount={persetujuanCount}
            setPersetujuanCount={setPersetujuanCount}
            onNotify={notify}
          />
        );
      case "pesan":
        return (
          <MahasiswaPesan
            inboxMessages={inboxMessages}
            sentMessages={sentMessages}
            messageContacts={messageContacts}
            onSendMessage={onSendMessage}
            onMarkMessageRead={onMarkMessageRead}
            onRefreshMessages={onRefreshMessages}
          />
        );
      default:
        return <MahasiswaProfil currentUser={currentUser} />;
    }
  };

  return (
    <div className="flex min-h-screen bg-[#eff3f8] font-sans text-slate-800">
      {/* Sidebar Mahasiswa */}
      <MahasiswaSidebar
        activeMenu={activeMenu}
        onSelect={handleSelectMenu}
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <main className="min-w-0 flex-1 p-8 pt-6">
          <MahasiswaTopbar
            currentUser={currentUser}
            actionNotice={actionNotice}
            inboxMessages={inboxMessages}
            onMarkMessageRead={onMarkMessageRead}
            onOpenPesan={() => handleSelectMenu("pesan")}
/>
          <div className="mt-7">{renderContent()}</div>
        </main>
      </div>
    </div>
  );
}
