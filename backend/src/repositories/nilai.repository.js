const { getPool, getSql } = require('../config/database');
const { resolvePendaftaranTables } = require('../utils/berkasTables');
const {
    STATUS_SIDANG,
    PROGRESS_STATUS_BY_JENIS,
    OUTCOME_BY_JENIS,
    JENIS_NILAI_BY_JENIS,
    isFinalStatus
} = require('../utils/statusSidang');

function parseCsvList(val) {
    if (!val) return [];
    return String(val)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
}

/** Menambahkan parameter IN (...) secara aman (parameterized) lalu mengembalikan placeholder-nya. */
function bindInList(req, prefix, type, values) {
    return values
        .map((val, idx) => {
            const name = `${prefix}_${idx}`;
            req.input(name, type, val);
            return `@${name}`;
        })
        .join(', ');
}

class NilaiRepository {
    /**
     * Memastikan seluruh mahasiswa memiliki baris Status_Sidang untuk Sempro & Sidang TA,
     * serta menyinkronkan status non-final terhadap tabel Berkas_Pendaftaran_Sempro dan Berkas_Pendaftaran_SidangTA.
     *
     * Status berkas induk bernilai 'approve' hanya jika dokumen "Berkas Pendaftaran" DAN "Turnitin"
     * sudah di-approve (lihat DokumenRepository._syncBerkasParentStatus), sehingga:
     *   - berkas approve         -> Sedang Mengikuti Sempro / Sedang Mengikuti Sidang Akhir
     *   - belum upload / belum lengkap / reject -> Belum Mengikuti Sidang
     * Status final (Lulus / Tidak Lulus) tidak pernah ditimpa.
     */
    async syncStatusSidangWithBerkas(pool) {
        const sql = getSql();
        const req = pool.request();
        req.input('st_belum', sql.NVarChar(50), STATUS_SIDANG.BELUM);
        req.input('st_sempro', sql.NVarChar(50), PROGRESS_STATUS_BY_JENIS.Sempro);
        req.input('st_semhas', sql.NVarChar(50), PROGRESS_STATUS_BY_JENIS.Semhas);
        req.input('st_ta', sql.NVarChar(50), PROGRESS_STATUS_BY_JENIS['Sidang TA']);
        req.input('st_ta_rek', sql.NVarChar(50), PROGRESS_STATUS_BY_JENIS.SidangTA_Rekognisi);

        await req.query(`
            INSERT INTO dbo.Status_Sidang (nim, jenis_sidang, [status])
            SELECT m.nim, js.jenis_sidang, @st_belum
            FROM dbo.Mahasiswa m
            CROSS JOIN (VALUES (N'Sempro'), (N'Semhas'), (N'Sidang TA'), (N'SidangTA_Rekognisi')) AS js(jenis_sidang)
            WHERE NOT EXISTS (
                SELECT 1
                FROM dbo.Status_Sidang ss
                WHERE ss.nim = m.nim AND ss.jenis_sidang = js.jenis_sidang
            );

            UPDATE ss
            SET
                ss.[status] = calc.next_status,
                ss.tanggal_diperbarui = SYSDATETIME()
            FROM dbo.Status_Sidang ss
            CROSS APPLY (
                SELECT CASE
                    WHEN ss.jenis_sidang = N'Sempro' AND EXISTS (
                        SELECT 1
                        FROM dbo.Berkas_Pendaftaran_Sempro bps
                        WHERE bps.nim = ss.nim
                          AND LOWER(ISNULL(bps.[status], '')) = 'approve'
                    ) THEN @st_sempro
                    WHEN ss.jenis_sidang = N'Semhas' AND EXISTS (
                        SELECT 1
                        FROM dbo.Berkas_Pendaftaran_Semhas bph
                        WHERE bph.nim = ss.nim
                          AND LOWER(ISNULL(bph.[status], '')) = 'approve'
                    ) THEN @st_semhas
                    WHEN ss.jenis_sidang = N'Sidang TA' AND EXISTS (
                        SELECT 1
                        FROM dbo.Berkas_Pendaftaran_SidangTA bpt
                        WHERE bpt.nim = ss.nim
                          AND LOWER(ISNULL(bpt.[status], '')) = 'approve'
                    ) THEN @st_ta
                    WHEN ss.jenis_sidang = N'SidangTA_Rekognisi' AND EXISTS (
                        SELECT 1
                        FROM dbo.Berkas_Pendaftaran_SidangTA_Rekognisi bpr
                        WHERE bpr.nim = ss.nim
                          AND LOWER(ISNULL(bpr.[status], '')) = 'approve'
                    ) THEN @st_ta_rek
                    ELSE @st_belum
                END AS next_status
            ) AS calc
            WHERE ss.[status] IN (@st_belum, @st_sempro, @st_semhas, @st_ta, @st_ta_rek)
              AND ss.[status] <> calc.next_status;
        `);
    }

    /**
     * Mengambil daftar nilai seluruh mahasiswa per tahap dengan dukungan slicer multi-filter & pagination server-side.
     * Hanya mahasiswa yang sudah mendaftar sidang (status bukan "Belum Mengikuti Sidang") yang ditampilkan.
     */
    async getRekapNilai({
        jenisSidang = 'Sempro',
        search = '',
        prodi = '',
        angkatan = '',
        status = '',
        dosen = '',
        page = 1,
        per_page = 10
    }) {
        const pool = await getPool();
        const sql = getSql();

        await this.syncStatusSidangWithBerkas(pool);

        const { jenisSidang: safeJenisSidang } = resolvePendaftaranTables(jenisSidang);
        jenisSidang = safeJenisSidang;

        const targetJenisNilai = JENIS_NILAI_BY_JENIS[jenisSidang];
        // Sempro: 1 pembimbing + 2 penguji (3); Semhas tidak dijadwalkan: maks 2 pembimbing (2); Sidang TA / Rekognisi: 2 pembimbing + 2 penguji (4)
        const maxSlots = (jenisSidang === 'Sidang TA' || jenisSidang === 'SidangTA_Rekognisi') ? 4 : jenisSidang === 'Semhas' ? 2 : 3;

        const prodiList = parseCsvList(prodi);
        const angkatanList = parseCsvList(angkatan)
            .map((v) => Number(v))
            .filter((n) => Number.isInteger(n) && n >= 2000 && n <= 2100);
        const statusList = parseCsvList(status);
        const dosenNip = String(dosen || '').trim();

        const baseFrom = `
            FROM dbo.Mahasiswa m
            JOIN dbo.Status_Sidang ss ON ss.nim = m.nim AND ss.jenis_sidang = @jenis_sidang
        `;

        const bindWhere = (req) => {
            req.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
            req.input('st_belum', sql.NVarChar(50), STATUS_SIDANG.BELUM);

            // FILTER UTAMA: hanya mahasiswa yang sudah mendaftar sidang
            // (berkas pendaftaran + Turnitin approve, atau sudah diputuskan Lulus/Tidak Lulus)
            const clauses = ['ss.[status] <> @st_belum'];

            if (search) {
                req.input('q', sql.NVarChar(100), `%${search}%`);
                clauses.push('(m.nama LIKE @q OR m.nim LIKE @q)');
            }
            if (prodiList.length > 0) {
                clauses.push(`m.prodi IN (${bindInList(req, 'prodi', sql.NVarChar(100), prodiList)})`);
            }
            if (angkatanList.length > 0) {
                clauses.push(`m.tahun_masuk IN (${bindInList(req, 'angk', sql.SmallInt, angkatanList)})`);
            }
            if (statusList.length > 0) {
                clauses.push(`ss.[status] IN (${bindInList(req, 'st', sql.NVarChar(50), statusList)})`);
            }
            if (dosenNip) {
                // Dosen yang terkait dengan mahasiswa pada tahap ini: pembimbing, penguji (Jadwal+Menguji), atau penilai.
                req.input('dosen_nip', sql.VarChar(25), dosenNip);
                req.input('jenis_nilai_filter', sql.NVarChar(20), targetJenisNilai);
                clauses.push(`(
                    EXISTS (
                        SELECT 1 FROM dbo.Pembimbing p
                        WHERE p.nim = m.nim AND p.nip = @dosen_nip AND p.[status] = N'Disetujui'
                    )
                    OR EXISTS (
                        SELECT 1 FROM dbo.Jadwal j
                        JOIN dbo.Menguji mg ON mg.id_jadwal = j.id_jadwal
                        WHERE j.nim = m.nim AND j.jenis_sidang = @jenis_sidang AND mg.nip = @dosen_nip AND j.diarsipkan = 0
                    )
                    OR EXISTS (
                        SELECT 1 FROM dbo.Nilai n
                        JOIN dbo.Detail_Nilai dn ON dn.id_nilai = n.id_nilai
                        WHERE n.nim = m.nim AND dn.jenis_nilai = @jenis_nilai_filter AND dn.nip = @dosen_nip
                    )
                )`);
            }

            return `WHERE ${clauses.join(' AND ')}`;
        };

        const countReq = pool.request();
        const countWhere = bindWhere(countReq);

        const facetsReq = pool.request();
        facetsReq.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
        facetsReq.input('st_belum', sql.NVarChar(50), STATUS_SIDANG.BELUM);

        const [countRes, facetRowsRes, dosenFacetRes] = await Promise.all([
            countReq.query(`SELECT COUNT(*) AS total ${baseFrom} ${countWhere}`),
            facetsReq.query(`
                SELECT m.prodi, m.tahun_masuk, ss.[status] AS status_sidang
                ${baseFrom}
                WHERE ss.[status] <> @st_belum
            `),
            pool.request().query(`SELECT nip, nama FROM dbo.Dosen ORDER BY nama ASC`)
        ]);

        const total = Number(countRes.recordset[0]?.total || 0);
        const lastPage = Math.max(1, Math.ceil(total / per_page));
        const safePage = Math.min(page, lastPage);
        const offset = (safePage - 1) * per_page;

        const { prodis, angkatans, statusCounts } = this._buildFacets(facetRowsRes.recordset);
        const outcomes = OUTCOME_BY_JENIS[jenisSidang];
        const expectedStatuses = [PROGRESS_STATUS_BY_JENIS[jenisSidang], outcomes.lulus, outcomes.tidak_lulus];

        const meta = {
            current_page: safePage,
            per_page,
            total,
            last_page: lastPage,
            facets: {
                prodis,
                angkatans,
                statuses: expectedStatuses.map((s) => ({ value: s, count: statusCounts[s] || 0 })),
                berkas_statuses: [],
                dosen: dosenFacetRes.recordset
            }
        };

        const dataReq = pool.request();
        const dataWhere = bindWhere(dataReq);
        dataReq.input('offset', sql.Int, offset);
        dataReq.input('per_page', sql.Int, per_page);

        const mhsRes = await dataReq.query(`
            SELECT
                m.nim,
                m.nama,
                m.prodi,
                m.tahun_masuk,
                m.judul,
                ss.[status] AS status_sidang,
                ss.tanggal_diperbarui
            ${baseFrom}
            ${dataWhere}
            ORDER BY m.nim ASC
            OFFSET @offset ROWS FETCH NEXT @per_page ROWS ONLY
        `);

        if (mhsRes.recordset.length === 0) {
            return { data: [], meta };
        }

        const pageNims = mhsRes.recordset.map((m) => m.nim);

        const pembReq = pool.request();
        const pembNimPh = bindInList(pembReq, 'nim', sql.VarChar(15), pageNims);

        const pengujiReq = pool.request();
        pengujiReq.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
        const pengujiNimPh = bindInList(pengujiReq, 'nim', sql.VarChar(15), pageNims);

        const detailReq = pool.request();
        detailReq.input('jenis_nilai', sql.NVarChar(20), targetJenisNilai);
        const detailNimPh = bindInList(detailReq, 'nim', sql.VarChar(15), pageNims);

        const [pembRes, pengujiRes, detailRes] = await Promise.all([
            pembReq.query(`
                SELECT p.nim, p.nip, d.nama AS nama_dosen, p.tanggal_pengajuan
                FROM dbo.Pembimbing p
                JOIN dbo.Dosen d ON p.nip = d.nip
                WHERE p.[status] = N'Disetujui' AND p.nim IN (${pembNimPh})
                ORDER BY p.nim ASC, p.tanggal_pengajuan ASC, p.nip ASC
            `),
            pengujiReq.query(`
                -- Dosen dari jadwal TERAKHIR mahasiswa untuk tahap ini: jadwal aktif didahulukan,
                -- bila sudah diarsipkan ("Hapus Hasil Generate") tetap dipakai sebagai riwayat penilai
                SELECT j.nim, mg.nip, d.nama AS nama_dosen, mg.peran, mg.urutan
                FROM dbo.Jadwal j
                JOIN dbo.Menguji mg ON mg.id_jadwal = j.id_jadwal
                JOIN dbo.Dosen d ON mg.nip = d.nip
                WHERE j.jenis_sidang = @jenis_sidang AND j.nim IN (${pengujiNimPh})
                  AND j.id_jadwal = (SELECT TOP 1 j2.id_jadwal FROM dbo.Jadwal j2
                                     WHERE j2.nim = j.nim AND j2.jenis_sidang = j.jenis_sidang
                                     ORDER BY j2.diarsipkan ASC, j2.id_jadwal DESC)
                ORDER BY j.nim ASC, mg.urutan ASC
            `),
            detailReq.query(`
                SELECT n.nim, dn.nip, d.nama AS nama_dosen, dn.nilai
                FROM dbo.Detail_Nilai dn
                JOIN dbo.Nilai n ON n.id_nilai = dn.id_nilai
                JOIN dbo.Dosen d ON d.nip = dn.nip
                WHERE dn.jenis_nilai = @jenis_nilai AND n.nim IN (${detailNimPh})
                ORDER BY n.nim ASC, dn.nip ASC
            `)
        ]);

        const groupByNim = (rows) => {
            const map = new Map();
            for (const row of rows) {
                if (!map.has(row.nim)) map.set(row.nim, []);
                map.get(row.nim).push(row);
            }
            return map;
        };
        const pembMap = groupByNim(pembRes.recordset);
        const pengujiMap = groupByNim(pengujiRes.recordset);

        const nilaiMap = new Map();
        for (const row of detailRes.recordset) {
            if (!nilaiMap.has(row.nim)) nilaiMap.set(row.nim, new Map());
            nilaiMap.get(row.nim).set(row.nip, {
                nip: row.nip,
                nama_dosen: row.nama_dosen,
                nilai: Number(row.nilai)
            });
        }

        const data = mhsRes.recordset.map((mhs) => {
            const studentScores = nilaiMap.get(mhs.nim) || new Map();
            const dosenByNip = new Map();

            // Semhas tidak dijadwalkan: tampilkan pembimbing yang disetujui (maks 2).
            // Sempro / Sidang TA / SidangTA_Rekognisi: ikuti susunan jadwal bila sudah dijadwalkan, atau fallback pembimbing.
            const dosenJadwal = jenisSidang === 'Semhas' ? [] : (pengujiMap.get(mhs.nim) || []);
            const sumber = dosenJadwal.length
                ? dosenJadwal.map((d) => ({ nip: d.nip, nama_dosen: d.nama_dosen, peran: d.peran || 'Penguji' }))
                : (pembMap.get(mhs.nim) || [])
                    .slice(0, (jenisSidang === 'Sidang TA' || jenisSidang === 'SidangTA_Rekognisi' || jenisSidang === 'Semhas') ? 2 : 1)
                    .map((p) => ({ nip: p.nip, nama_dosen: p.nama_dosen, peran: 'Pembimbing' }));
            for (const d of sumber) {
                if (dosenByNip.has(d.nip)) continue;
                dosenByNip.set(d.nip, {
                    ...d,
                    nilai: studentScores.has(d.nip) ? studentScores.get(d.nip).nilai : null
                });
            }

            for (const [nip, sc] of studentScores.entries()) {
                if (!dosenByNip.has(nip)) {
                    dosenByNip.set(nip, { nip, nama_dosen: sc.nama_dosen, peran: 'Penilai', nilai: sc.nilai });
                }
            }

            const mergedDosen = Array.from(dosenByNip.values());
            const dosenSlots = Array.from({ length: maxSlots }, (_, idx) => {
                const entry = mergedDosen[idx];
                return entry
                    ? { slot: idx + 1, ...entry }
                    : { slot: idx + 1, nip: null, nama_dosen: null, peran: null, nilai: null };
            });

            const scoredValues = mergedDosen
                .map((d) => d.nilai)
                .filter((v) => typeof v === 'number' && !Number.isNaN(v));
            const rataRata =
                scoredValues.length > 0
                    ? Number((scoredValues.reduce((a, b) => a + b, 0) / scoredValues.length).toFixed(2))
                    : null;

            return {
                nim: mhs.nim,
                nama: mhs.nama,
                prodi: mhs.prodi,
                tahun_masuk: mhs.tahun_masuk,
                judul: mhs.judul,
                jenis_sidang: jenisSidang,
                jenis_nilai: targetJenisNilai,
                status: mhs.status_sidang,
                tanggal_diperbarui: mhs.tanggal_diperbarui || null,
                dosen_slots: dosenSlots,
                rata_rata: rataRata
            };
        });

        return { data, meta };
    }

    _buildFacets(rows) {
        const prodiSet = new Set();
        const angkatanSet = new Set();
        const statusCounts = {};
        for (const r of rows) {
            if (r.prodi) prodiSet.add(r.prodi);
            if (r.tahun_masuk) angkatanSet.add(Number(r.tahun_masuk));
            statusCounts[r.status_sidang] = (statusCounts[r.status_sidang] || 0) + 1;
        }
        return {
            prodis: Array.from(prodiSet).sort((a, b) => a.localeCompare(b)),
            angkatans: Array.from(angkatanSet).sort((a, b) => b - a),
            statusCounts
        };
    }

    /**
     * Memperbarui Status_Sidang mahasiswa saat SuperAdmin menekan tombol Lulus / Tidak Lulus
     * di dashboard "Daftar Nilai & Kelulusan".
     *
     * Aturan: keputusan hanya boleh diberikan jika mahasiswa sudah mendaftar sidang pada tahap tsb
     * (status saat ini "Sedang Mengikuti ..." atau sudah final dan ingin dikoreksi).
     * Mahasiswa berstatus "Belum Mengikuti Sidang" ditolak.
     */
    async updateStatusSidang({ nim, jenisSidang, keputusan }) {
        const nextStatus = OUTCOME_BY_JENIS[jenisSidang]?.[keputusan];
        if (!nextStatus) {
            throw new Error('Kombinasi jenis_sidang dan keputusan tidak valid');
        }

        const pool = await getPool();
        const sql = getSql();
        const transaction = new sql.Transaction(pool);

        let txStarted = false;
        try {
            await transaction.begin();
            txStarted = true;

            const mhsReq = new sql.Request(transaction);
            mhsReq.input('nim', sql.VarChar(15), nim);
            const mhsRes = await mhsReq.query(`
                SELECT nim, nama FROM dbo.Mahasiswa WITH (UPDLOCK, HOLDLOCK) WHERE nim = @nim
            `);
            if (mhsRes.recordset.length === 0) {
                await transaction.rollback();
                txStarted = false;
                return { outcome: 'MAHASISWA_NOT_FOUND' };
            }

            const curReq = new sql.Request(transaction);
            curReq.input('nim', sql.VarChar(15), nim);
            curReq.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
            const curRes = await curReq.query(`
                SELECT [status]
                FROM dbo.Status_Sidang WITH (UPDLOCK, HOLDLOCK)
                WHERE nim = @nim AND jenis_sidang = @jenis_sidang
            `);

            const prevStatus = curRes.recordset[0]?.status || null;
            const allowedPrev = [
                PROGRESS_STATUS_BY_JENIS[jenisSidang],
                OUTCOME_BY_JENIS[jenisSidang].lulus,
                OUTCOME_BY_JENIS[jenisSidang].tidak_lulus
            ];
            if (!prevStatus || !allowedPrev.includes(prevStatus)) {
                await transaction.rollback();
                txStarted = false;
                return {
                    outcome: 'NOT_REGISTERED',
                    nama: mhsRes.recordset[0].nama,
                    previousStatus: prevStatus || STATUS_SIDANG.BELUM
                };
            }

            const updReq = new sql.Request(transaction);
            updReq.input('nim', sql.VarChar(15), nim);
            updReq.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
            updReq.input('status', sql.NVarChar(50), nextStatus);
            const updRes = await updReq.query(`
                UPDATE dbo.Status_Sidang
                SET [status] = @status, tanggal_diperbarui = SYSDATETIME()
                OUTPUT INSERTED.nim, INSERTED.jenis_sidang, INSERTED.[status], INSERTED.tanggal_diperbarui
                WHERE nim = @nim AND jenis_sidang = @jenis_sidang
            `);

            await transaction.commit();
            txStarted = false;

            return {
                outcome: 'SUCCESS',
                nama: mhsRes.recordset[0].nama,
                previousStatus: prevStatus,
                record: updRes.recordset[0]
            };
        } catch (err) {
            if (txStarted) {
                await transaction.rollback().catch(() => {});
            }
            throw err;
        }
    }

    /**
     * Daftar mahasiswa untuk dashboard "Input Nilai" (Dosen & Admin Divisi TA).
     *
     * scope = 'diuji' : hanya mahasiswa yang diuji oleh dosen login (Jadwal + Menguji) pada tahap ini.
     * scope = 'semua' : semua mahasiswa yang sudah mendaftar sidang (khusus SuperAdmin).
     * Pada kedua scope, mahasiswa berstatus "Belum Mengikuti Sidang" tidak ditampilkan.
     */
    async getInputNilaiList({
        jenisSidang = 'Sempro',
        nip = null,
        scope = 'diuji',
        search = '',
        status = '',
        prodi = '',
        angkatan = '',
        page = 1,
        per_page = 10
    }) {
        const pool = await getPool();
        const sql = getSql();

        await this.syncStatusSidangWithBerkas(pool);

        const { jenisSidang: safeJenisSidang } = resolvePendaftaranTables(jenisSidang);
        jenisSidang = safeJenisSidang;
        const jenisNilai = JENIS_NILAI_BY_JENIS[jenisSidang];
        const actorNip = nip ? String(nip).trim() : '';
        const onlyDiuji = scope !== 'semua' && Boolean(actorNip);

        const statusList = parseCsvList(status);
        const prodiList = parseCsvList(prodi);
        const angkatanList = parseCsvList(angkatan)
            .map((v) => Number(v))
            .filter((n) => Number.isInteger(n) && n >= 2000 && n <= 2100);

        const baseFrom = `
            FROM dbo.Mahasiswa m
            JOIN dbo.Status_Sidang ss ON ss.nim = m.nim AND ss.jenis_sidang = @jenis_sidang
        `;

        const bindBase = (req) => {
            req.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
            req.input('st_belum', sql.NVarChar(50), STATUS_SIDANG.BELUM);
            req.input('actor_nip', sql.VarChar(25), actorNip);
            const clauses = ['ss.[status] <> @st_belum'];
            if (onlyDiuji) {
                if (jenisSidang === 'Semhas') {
                    clauses.push(`EXISTS (
                        SELECT 1 FROM dbo.Pembimbing p
                        WHERE p.nim = m.nim AND p.nip = @actor_nip AND p.[status] = N'Disetujui'
                    )`);
                } else {
                    clauses.push(`EXISTS (
                        SELECT 1 FROM dbo.Jadwal j
                        JOIN dbo.Menguji mg ON mg.id_jadwal = j.id_jadwal
                        WHERE j.nim = m.nim AND j.jenis_sidang = @jenis_sidang AND mg.nip = @actor_nip AND j.diarsipkan = 0
                    )`);
                }
            }
            return clauses;
        };

        const bindWhere = (req) => {
            const clauses = bindBase(req);
            if (search) {
                req.input('q', sql.NVarChar(100), `%${search}%`);
                clauses.push('(m.nama LIKE @q OR m.nim LIKE @q)');
            }
            if (statusList.length > 0) {
                clauses.push(`ss.[status] IN (${bindInList(req, 'st', sql.NVarChar(50), statusList)})`);
            }
            if (prodiList.length > 0) {
                clauses.push(`m.prodi IN (${bindInList(req, 'prodi', sql.NVarChar(100), prodiList)})`);
            }
            if (angkatanList.length > 0) {
                clauses.push(`m.tahun_masuk IN (${bindInList(req, 'angk', sql.SmallInt, angkatanList)})`);
            }
            return `WHERE ${clauses.join(' AND ')}`;
        };

        const countReq = pool.request();
        const countWhere = bindWhere(countReq);
        const facetReq = pool.request();
        const facetWhere = `WHERE ${bindBase(facetReq).join(' AND ')}`;

        const [countRes, facetRes] = await Promise.all([
            countReq.query(`SELECT COUNT(*) AS total ${baseFrom} ${countWhere}`),
            facetReq.query(`SELECT m.prodi, m.tahun_masuk, ss.[status] AS status_sidang ${baseFrom} ${facetWhere}`)
        ]);

        const total = Number(countRes.recordset[0]?.total || 0);
        const lastPage = Math.max(1, Math.ceil(total / per_page));
        const safePage = Math.min(page, lastPage);
        const offset = (safePage - 1) * per_page;

        const { prodis, angkatans, statusCounts } = this._buildFacets(facetRes.recordset);
        const outcomes = OUTCOME_BY_JENIS[jenisSidang];
        const statuses = [PROGRESS_STATUS_BY_JENIS[jenisSidang], outcomes.lulus, outcomes.tidak_lulus].map((s) => ({
            value: s,
            count: statusCounts[s] || 0
        }));

        const meta = {
            current_page: safePage,
            per_page,
            total,
            last_page: lastPage,
            scope: onlyDiuji ? 'diuji' : 'semua',
            nip: actorNip || null,
            jenis_nilai: jenisNilai,
            facets: { prodis, angkatans, statuses }
        };

        const dataReq = pool.request();
        const dataWhere = bindWhere(dataReq);
        dataReq.input('jenis_nilai', sql.NVarChar(20), jenisNilai);
        dataReq.input('offset', sql.Int, offset);
        dataReq.input('per_page', sql.Int, per_page);

        const dataRes = await dataReq.query(`
            SELECT
                m.nim,
                m.nama,
                m.prodi,
                m.tahun_masuk,
                m.judul,
                ss.[status] AS status_sidang,
                jd.id_jadwal,
                CONVERT(VARCHAR(10), jd.tanggal, 23) AS tanggal,
                CONVERT(VARCHAR(5), jd.jam_mulai, 108) AS jam_mulai,
                CONVERT(VARCHAR(5), jd.jam_selesai, 108) AS jam_selesai,
                jd.nama_ruangan,
                CASE WHEN ${jenisSidang === 'Semhas'
                    ? `EXISTS (
                        SELECT 1 FROM dbo.Pembimbing p2
                        WHERE p2.nim = m.nim AND p2.nip = @actor_nip AND p2.[status] = N'Disetujui'
                    )`
                    : `EXISTS (
                        SELECT 1 FROM dbo.Jadwal j2
                        JOIN dbo.Menguji mg2 ON mg2.id_jadwal = j2.id_jadwal
                        WHERE j2.nim = m.nim AND j2.jenis_sidang = @jenis_sidang AND mg2.nip = @actor_nip AND j2.diarsipkan = 0
                    )`} THEN 1 ELSE 0 END AS is_penguji,
                nilai_saya.nilai AS nilai_saya,
                rekap.jumlah_nilai,
                rekap.rata_rata
            ${baseFrom}
            OUTER APPLY (
                SELECT TOP 1 j.id_jadwal, j.tanggal, s.jam_mulai, s2.jam_selesai, r.nama_ruangan
                FROM dbo.Jadwal j
                JOIN dbo.Sesi s ON s.id_sesi = j.id_sesi
                JOIN dbo.Sesi s2 ON s2.id_sesi = ISNULL(j.id_sesi_selesai, j.id_sesi)
                LEFT JOIN dbo.Ruangan r ON r.id_ruangan = j.id_ruangan
                WHERE j.nim = m.nim AND j.jenis_sidang = @jenis_sidang AND j.diarsipkan = 0
                ORDER BY j.tanggal DESC, j.id_jadwal DESC
            ) jd
            OUTER APPLY (
                SELECT TOP 1 dn.nilai
                FROM dbo.Nilai n
                JOIN dbo.Detail_Nilai dn ON dn.id_nilai = n.id_nilai
                WHERE n.nim = m.nim AND dn.jenis_nilai = @jenis_nilai AND dn.nip = @actor_nip
            ) nilai_saya
            OUTER APPLY (
                SELECT COUNT(*) AS jumlah_nilai, CAST(AVG(dn.nilai) AS DECIMAL(5, 2)) AS rata_rata
                FROM dbo.Nilai n
                JOIN dbo.Detail_Nilai dn ON dn.id_nilai = n.id_nilai
                WHERE n.nim = m.nim AND dn.jenis_nilai = @jenis_nilai
            ) rekap
            ${dataWhere}
            ORDER BY m.nama ASC, m.nim ASC
            OFFSET @offset ROWS FETCH NEXT @per_page ROWS ONLY
        `);

        const data = dataRes.recordset.map((r) => {
            const isPenguji = Boolean(r.is_penguji);
            const final = isFinalStatus(r.status_sidang);
            return {
                nim: r.nim,
                nama: r.nama,
                prodi: r.prodi,
                tahun_masuk: r.tahun_masuk,
                judul: r.judul,
                jenis_sidang: jenisSidang,
                jenis_nilai: jenisNilai,
                status: r.status_sidang,
                jadwal: r.id_jadwal
                    ? {
                        id_jadwal: r.id_jadwal,
                        tanggal: r.tanggal,
                        jam_mulai: r.jam_mulai,
                        jam_selesai: r.jam_selesai,
                        nama_ruangan: r.nama_ruangan || null
                    }
                    : null,
                is_penguji: isPenguji,
                nilai_saya: r.nilai_saya === null || r.nilai_saya === undefined ? null : Number(r.nilai_saya),
                jumlah_nilai: Number(r.jumlah_nilai || 0),
                rata_rata: r.rata_rata === null || r.rata_rata === undefined ? null : Number(r.rata_rata),
                can_edit: isPenguji && !final
            };
        });

        return { data, meta };
    }

    /**
     * Menyimpan (insert/update) nilai seorang dosen penguji untuk satu mahasiswa pada satu tahap sidang.
     * Validasi:
     *  - mahasiswa ada dan statusnya "Sedang Mengikuti Sempro" / "Sedang Mengikuti Sidang Akhir"
     *    (belum mendaftar -> ditolak; sudah Lulus/Tidak Lulus -> nilai dikunci)
     *  - dosen (NIP) terdaftar sebagai penguji mahasiswa tsb di tabel Jadwal + Menguji
     */
    async saveNilai({ nim, jenisSidang, nilai, nip, adminId = null }) {
        const { jenisSidang: safeJenisSidang } = resolvePendaftaranTables(jenisSidang);
        jenisSidang = safeJenisSidang;
        const jenisNilai = JENIS_NILAI_BY_JENIS[jenisSidang];

        const pool = await getPool();
        const sql = getSql();
        const transaction = new sql.Transaction(pool);

        let txStarted = false;
        try {
            await transaction.begin();
            txStarted = true;

            const rollbackWith = async (payload) => {
                await transaction.rollback();
                txStarted = false;
                return payload;
            };

            const ctxReq = new sql.Request(transaction);
            ctxReq.input('nim', sql.VarChar(15), nim);
            ctxReq.input('nip', sql.VarChar(25), nip);
            ctxReq.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
            const ctxRes = await ctxReq.query(`
                SELECT
                    m.nim,
                    m.nama,
                    (SELECT TOP 1 ss.[status] FROM dbo.Status_Sidang ss
                     WHERE ss.nim = m.nim AND ss.jenis_sidang = @jenis_sidang) AS status_sidang,
                    CASE WHEN ${jenisSidang === 'Semhas'
                        ? `EXISTS (
                            SELECT 1 FROM dbo.Pembimbing p
                            WHERE p.nim = m.nim AND p.nip = @nip AND p.[status] = N'Disetujui'
                        )`
                        : `EXISTS (
                            SELECT 1 FROM dbo.Jadwal j
                            JOIN dbo.Menguji mg ON mg.id_jadwal = j.id_jadwal
                            WHERE j.nim = m.nim AND j.jenis_sidang = @jenis_sidang AND mg.nip = @nip AND j.diarsipkan = 0
                        )`} THEN 1 ELSE 0 END AS is_penguji
                FROM dbo.Mahasiswa m WITH (UPDLOCK, HOLDLOCK)
                WHERE m.nim = @nim
            `);

            const ctx = ctxRes.recordset[0];
            if (!ctx) return await rollbackWith({ outcome: 'MAHASISWA_NOT_FOUND' });

            const currentStatus = ctx.status_sidang || STATUS_SIDANG.BELUM;
            if (currentStatus === STATUS_SIDANG.BELUM) {
                return await rollbackWith({ outcome: 'NOT_REGISTERED', nama: ctx.nama, status: currentStatus });
            }
            if (isFinalStatus(currentStatus)) {
                return await rollbackWith({ outcome: 'LOCKED', nama: ctx.nama, status: currentStatus });
            }
            if (!ctx.is_penguji) {
                return await rollbackWith({ outcome: 'NOT_PENGUJI', nama: ctx.nama });
            }

            // Ambil/buat header Nilai (1 baris per mahasiswa, kolom id_admin wajib diisi)
            const nilaiHdrReq = new sql.Request(transaction);
            nilaiHdrReq.input('nim', sql.VarChar(15), nim);
            const nilaiHdrRes = await nilaiHdrReq.query(`
                SELECT id_nilai FROM dbo.Nilai WITH (UPDLOCK, HOLDLOCK) WHERE nim = @nim
            `);

            let idNilai = nilaiHdrRes.recordset[0]?.id_nilai;
            if (!idNilai) {
                const adminReq = new sql.Request(transaction);
                adminReq.input('admin_id', sql.Int, Number.isInteger(adminId) ? adminId : null);
                adminReq.input('nip', sql.VarChar(25), nip);
                const adminRes = await adminReq.query(`
                    SELECT COALESCE(
                        (SELECT id_admin FROM dbo.Admin_Dosen_TA WHERE id_admin = @admin_id),
                        (SELECT TOP 1 id_admin FROM dbo.Menjabat WHERE nip = @nip ORDER BY id_admin),
                        (SELECT TOP 1 id_admin FROM dbo.Admin_Dosen_TA ORDER BY id_admin)
                    ) AS id_admin
                `);
                const resolvedAdminId = adminRes.recordset[0]?.id_admin;
                if (!resolvedAdminId) {
                    return await rollbackWith({ outcome: 'NO_ADMIN' });
                }

                const insHdrReq = new sql.Request(transaction);
                insHdrReq.input('nim', sql.VarChar(15), nim);
                insHdrReq.input('id_admin', sql.Int, resolvedAdminId);
                const insHdrRes = await insHdrReq.query(`
                    INSERT INTO dbo.Nilai (nim, id_admin)
                    OUTPUT INSERTED.id_nilai
                    VALUES (@nim, @id_admin)
                `);
                idNilai = insHdrRes.recordset[0].id_nilai;
            }

            const prevReq = new sql.Request(transaction);
            prevReq.input('id_nilai', sql.Int, idNilai);
            prevReq.input('nip', sql.VarChar(25), nip);
            prevReq.input('jenis_nilai', sql.NVarChar(20), jenisNilai);
            const prevRes = await prevReq.query(`
                SELECT nilai FROM dbo.Detail_Nilai WITH (UPDLOCK, HOLDLOCK)
                WHERE id_nilai = @id_nilai AND nip = @nip AND jenis_nilai = @jenis_nilai
            `);
            const previousNilai = prevRes.recordset[0] ? Number(prevRes.recordset[0].nilai) : null;

            const upsertReq = new sql.Request(transaction);
            upsertReq.input('id_nilai', sql.Int, idNilai);
            upsertReq.input('nip', sql.VarChar(25), nip);
            upsertReq.input('jenis_nilai', sql.NVarChar(20), jenisNilai);
            upsertReq.input('nilai', sql.Decimal(5, 2), nilai);
            if (prevRes.recordset.length > 0) {
                await upsertReq.query(`
                    UPDATE dbo.Detail_Nilai SET nilai = @nilai
                    WHERE id_nilai = @id_nilai AND nip = @nip AND jenis_nilai = @jenis_nilai
                `);
            } else {
                await upsertReq.query(`
                    INSERT INTO dbo.Detail_Nilai (id_nilai, nip, nilai, jenis_nilai)
                    VALUES (@id_nilai, @nip, @nilai, @jenis_nilai)
                `);
            }

            await transaction.commit();
            txStarted = false;

            return {
                outcome: 'SUCCESS',
                nama: ctx.nama,
                record: {
                    nim,
                    nama: ctx.nama,
                    nip,
                    jenis_sidang: jenisSidang,
                    jenis_nilai: jenisNilai,
                    nilai: Number(nilai),
                    previous_nilai: previousNilai
                }
            };
        } catch (err) {
            if (txStarted) {
                await transaction.rollback().catch(() => {});
            }
            throw err;
        }
    }
}

module.exports = new NilaiRepository();
