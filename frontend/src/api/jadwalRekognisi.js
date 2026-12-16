import { apiFetch } from "./auth.js";

const BASE = "/jadwal-rekognisi";
const url = (id) => `${BASE}/${encodeURIComponent(id)}`;
const kirim = (method, data) => ({ method, body: JSON.stringify(data) });

export const jadwalRekognisiApi = {
  list: () => apiFetch(BASE),
  create: (data) => apiFetch(BASE, kirim("POST", data)),
  update: (id, data) => apiFetch(url(id), kirim("PUT", data)),
  remove: (id) => apiFetch(url(id), { method: "DELETE" }),
  nilai: (id, data) => apiFetch(`${url(id)}/penilaian`, kirim("PATCH", data)),
};
