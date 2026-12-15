import { useEffect, useState } from "react";
import { authApi } from "../api/auth.js";

/**
 * Cadangan bila API /sesi belum bisa diakses. Nilainya sama dengan seed master dbo.Sesi
 * (migrasi 12_rapikan_penjadwalan.sql); sumber kebenaran tetap tabel Sesi di database.
 */
export const SESI_FALLBACK = Array.from({ length: 9 }, (_, i) => {
  const mulai = String(8 + i).padStart(2, "0");
  const selesai = String(9 + i).padStart(2, "0");
  return { id_sesi: i + 1, nama_sesi: `Sesi ${i + 1}`, jam_mulai: `${mulai}:00`, jam_selesai: `${selesai}:00` };
});

let cache = null;

/** Master sesi sidang dari backend (GET /api/v1/sesi), di-cache per sesi halaman. */
export function useSesiList() {
  const [sesiList, setSesiList] = useState(cache || SESI_FALLBACK);
  const [fromServer, setFromServer] = useState(Boolean(cache));

  useEffect(() => {
    if (cache) return undefined;
    let aktif = true;
    authApi
      .getSesi()
      .then((res) => {
        if (aktif && Array.isArray(res?.data) && res.data.length > 0) {
          cache = res.data;
          setSesiList(res.data);
          setFromServer(true);
        }
      })
      .catch(() => {});
    return () => {
      aktif = false;
    };
  }, []);

  return { sesiList, fromServer };
}
