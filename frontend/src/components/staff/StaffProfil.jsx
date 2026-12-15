function InfoBox({ label, value, className = "", accent = false }) {
  return (
    <div className={`info-box ${className}`}>
      <p className="info-label">{label}</p>
      <p className={accent ? "mt-2 text-base font-bold text-brand-700" : "info-value"}>
        {value || "-"}
      </p>
    </div>
  );
}

/**
 * Kartu profil modern untuk akun Dosen dan Admin Divisi TA.
 */
export default function StaffProfil({ currentUser, isRoleAdminTA }) {
  const nama = currentUser?.nama || "Pengguna";
  const email = currentUser?.email || "-";
  const peran = currentUser?.peran || currentUser?.role || (isRoleAdminTA ? "SuperAdmin" : "Admin");
  const roleLabel = isRoleAdminTA ? "Admin Divisi TA (SuperAdmin)" : "Dosen Pembimbing (Admin)";
  const initial = nama ? nama.charAt(0).toUpperCase() : "D";

  return (
    <section className="hero-gradient min-h-[720px] rounded-[32px] px-6 pb-12 pt-12 shadow-hero sm:px-12">
      <h1 className="text-4xl font-extrabold leading-[1.15] tracking-tight text-white sm:text-[40px]">
        Selamat Datang di
        <br />
        <span className="text-amber-300">Penjadwalan TA UNS</span>
      </h1>

      <div className="mt-8 rounded-[32px] bg-white p-6 shadow-sm sm:p-8">
        {/* Identitas Dosen / Admin */}
        <div className="flex items-center gap-5 border-b border-slate-100 pb-8">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl brand-gradient text-3xl font-bold text-white shadow-sm">
            {initial}
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">{nama}</h2>
            <p className="text-[15px] text-slate-500">{email}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="inline-block rounded-md bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-700">
                Peran: {peran}
              </span>
              <span className="inline-block rounded-md bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {roleLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Detail Kepegawaian & Kepakaran */}
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <InfoBox label="NIP (Nomor Induk Pegawai)" value={currentUser?.nip} />
          {currentUser?.jumlah_bimbingan !== null && currentUser?.jumlah_bimbingan !== undefined ? (
            <InfoBox
              label="Jumlah Mahasiswa Bimbingan"
              value={`${currentUser.jumlah_bimbingan} Mahasiswa`}
            />
          ) : (
            <InfoBox label="Status Akses" value={roleLabel} />
          )}
          {currentUser?.kepakaran && (
            <InfoBox
              label="Bidang Kepakaran"
              value={currentUser.kepakaran}
              accent
              className="md:col-span-2"
            />
          )}
        </div>
      </div>
    </section>
  );
}
