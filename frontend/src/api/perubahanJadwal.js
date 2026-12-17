import { apiFetch } from "./auth.js";

const kirim = (method, data) => ({ method, body: JSON.stringify(data) });
const id = (v) => encodeURIComponent(v);

let ruanganCache = null;

/** Perubahan jadwal sidang: pengajuan dosen dan keputusan / perubahan langsung oleh Admin TA. */
export const perubahanJadwalApi = {
  // Pengajuan (tabel Reschedule)
  list: () => apiFetch("/perubahan-jadwal"),
  ajukan: (data) => apiFetch("/perubahan-jadwal", kirim("POST", data)),
  tarik: (idPengajuan) => apiFetch(`/perubahan-jadwal/${id(idPengajuan)}/tarik`, { method: "PATCH" }),
  setujui: (idPengajuan, data) => apiFetch(`/perubahan-jadwal/${id(idPengajuan)}/setujui`, kirim("POST", data)),
  tolak: (idPengajuan, data) => apiFetch(`/perubahan-jadwal/${id(idPengajuan)}/tolak`, kirim("POST", data)),

  // Perubahan langsung oleh admin
  cek: (idJadwal, data) => apiFetch(`/jadwal/${id(idJadwal)}/cek-perubahan`, kirim("POST", data)),
  ubah: (idJadwal, data) => apiFetch(`/jadwal/${id(idJadwal)}`, kirim("PATCH", data)),
  batal: (idJadwal, data) => apiFetch(`/jadwal/${id(idJadwal)}/batal`, kirim("POST", data)),
  ruangan: async () => {
    if (!ruanganCache) {
      const res = await apiFetch("/jadwal/ruangan");
      ruanganCache = Array.isArray(res?.data) ? res.data : [];
    }
    return ruanganCache;
  },
};
