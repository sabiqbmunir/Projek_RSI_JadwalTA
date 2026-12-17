import { apiFetch } from "./auth.js";

/** Pemakaian ruangan: ruangan dianggap kosong kecuali dipakai (impor Google Sheets atau input admin). */
export const pemakaianRuanganApi = {
  list: (idRuangan) => apiFetch(`/pemakaian-ruangan${idRuangan ? `?id_ruangan=${encodeURIComponent(idRuangan)}` : ""}`),
  create: (data) => apiFetch("/pemakaian-ruangan", { method: "POST", body: JSON.stringify(data) }),
  remove: (id) => apiFetch(`/pemakaian-ruangan/${encodeURIComponent(id)}`, { method: "DELETE" }),
};
