const { getPool, getSql } = require('../config/database');

const STATUS_SIDANG_OUTCOME = {
    Sempro: {
        lulus: 'Lulus Sidang Sempro',
        tidak_lulus: 'Tidak Lulus Sidang Sempro'
    },
    'Sidang TA': {
        lulus: 'Lulus Sidang Akhir',
        tidak_lulus: 'Tidak Lulus Sidang Akhir'
    }
};

function parseCsvList(val) {
    if (!val) return [];
    return String(val)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
}

class NilaiRepository {
    /**
     * Memastikan seluruh mahasiswa memiliki baris Status_Sidang untuk Sempro & Sidang TA,
     * serta menyinkronkan status non-final terhadap tabel Berkas_Pendaftaran.
     */
    async syncStatusSidangWithBerkas(pool) {
        await pool.request().query(`
            INSERT INTO dbo.Status_Sidang (nim, jenis_sidang, [status])
            SELECT m.nim, js.jenis_sidang, N'Belum Mengikuti Sidang'
            FROM dbo.Mahasiswa m
            CROSS JOIN (VALUES (N'Sempro'), (N'Sidang TA')) AS js(jenis_sidang)
            WHERE NOT EXISTS (
                SELECT 1
                FROM dbo.Status_Sidang ss
                WHERE ss.nim = m.nim AND ss.jenis_sidang = js.jenis_sidang
            );

            UPDATE ss
            SET
                ss.[status] = CASE
                    WHEN EXISTS (
                        SELECT 1
                        FROM dbo.Berkas_Pendaftaran bp
                        WHERE bp.nim = ss.nim
                          AND bp.jenis_sidang = ss.jenis_sidang
                          AND LOWER(ISNULL(bp.[status], '')) = 'approve'
                    )
                    THEN CASE
                        WHEN ss.jenis_sidang = N'Sempro' THEN N'Sedang Mengikuti Sempro'
                        ELSE N'Sedang Mengikuti Sidang Akhir'
                    END
                    ELSE N'Belum Mengikuti Sidang'
                END,
                ss.tanggal_diperbarui = SYSDATETIME()
            FROM dbo.Status_Sidang ss
            WHERE ss.[status] IN (
                N'Belum Mengikuti Sidang',
                N'Sedang Mengikuti Sempro',
                N'Sedang Mengikuti Sidang Akhir'
            )
              AND ss.[status] <> CASE
                    WHEN EXISTS (
                        SELECT 1
                        FROM dbo.Berkas_Pendaftaran bp
                        WHERE bp.nim = ss.nim
                          AND bp.jenis_sidang = ss.jenis_sidang
                          AND LOWER(ISNULL(bp.[status], '')) = 'approve'
                    )
                    THEN CASE
                        WHEN ss.jenis_sidang = N'Sempro' THEN N'Sedang Mengikuti Sempro'
                        ELSE N'Sedang Mengikuti Sidang Akhir'
                    END
                    ELSE N'Belum Mengikuti Sidang'
                END;
        `);
    }

    /**
     * Mengambil daftar nilai seluruh mahasiswa per tahap dengan dukungan slicer multi-filter & pagination server-side.
     */
    async getRekapNilai({
        jenisSidang = 'Sempro',
        search = '',
        prodi = '',
        angkatan = '',
        status = '',
        statusBerkas = '',
        dosen = '',
        page = 1,
        per_page = 10
    }) {
        const pool = await getPool();
        const sql = getSql();

        await this.syncStatusSidangWithBerkas(pool);

        const targetJenisNilai = jenisSidang === 'Sempro' ? 'Sempro' : 'Sidang Akhir';
        const maxSlots = jenisSidang === 'Sempro' ? 3 : 4;

        const prodiList = parseCsvList(prodi);
        const angkatanList = parseCsvList(angkatan)
            .map((v) => Number(v))
            .filter((n) => Number.isInteger(n) && n >= 2000 && n <= 2100);
        const statusList = parseCsvList(status);
        const berkasList = parseCsvList(statusBerkas).map((v) => v.toLowerCase());
        const dosenNip = String(dosen || '').trim();

        const bindWhere = (req) => {
            req.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
            const clauses = [];

            if (search) {
                req.input('q', sql.NVarChar(100), `%${search}%`);
                clauses.push('(m.nama LIKE @q OR m.nim LIKE @q)');
            }

            if (prodiList.length > 0) {
                const ph = prodiList.map((val, idx) => {
                    const name = `prodi_${idx}`;
                    req.input(name, sql.NVarChar(100), val);
                    return `@${name}`;
                });
                clauses.push(`m.prodi IN (${ph.join(', ')})`);
            }

            if (angkatanList.length > 0) {
                const ph = angkatanList.map((val, idx) => {
                    const name = `angk_${idx}`;
                    req.input(name, sql.SmallInt, val);
                    return `@${name}`;
                });
                clauses.push(`m.tahun_masuk IN (${ph.join(', ')})`);
            }

            if (statusList.length > 0) {
                const ph = statusList.map((val, idx) => {
                    const name = `st_${idx}`;
                    req.input(name, sql.NVarChar(50), val);
                    return `@${name}`;
                });
                clauses.push(`COALESCE(ss.[status], N'Belum Mengikuti Sidang') IN (${ph.join(', ')})`);
            }

            if (berkasList.length > 0) {
                const ph = berkasList.map((val, idx) => {
                    const name = `brk_${idx}`;
                    req.input(name, sql.VarChar(20), val);
                    return `@${name}`;
                });
                clauses.push(`(
                    CASE
                        WHEN LOWER(ISNULL(bp.[status], '')) = 'approve' THEN 'approve'
                        WHEN LOWER(ISNULL(bp.[status], '')) = 'reject' THEN 'reject'
                        ELSE 'belum_upload'
                    END
                ) IN (${ph.join(', ')})`);
            }

            if (dosenNip) {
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
                        WHERE j.nim = m.nim AND j.jenis_sidang = @jenis_sidang AND mg.nip = @dosen_nip
                    )
                    OR EXISTS (
                        SELECT 1 FROM dbo.Nilai n
                        JOIN dbo.Detail_Nilai dn ON dn.id_nilai = n.id_nilai
                        WHERE n.nim = m.nim AND dn.jenis_nilai = @jenis_nilai_filter AND dn.nip = @dosen_nip
                    )
                )`);
            }

            return clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
        };

        const countReq = pool.request();
        const countWhere = bindWhere(countReq);

        const facetsReq = pool.request();
        facetsReq.input('jenis_sidang', sql.NVarChar(20), jenisSidang);

        const [countRes, facetRowsRes, dosenFacetRes] = await Promise.all([
            countReq.query(`
                SELECT COUNT(*) AS total
                FROM dbo.Mahasiswa m
                LEFT JOIN dbo.Status_Sidang ss ON ss.nim = m.nim AND ss.jenis_sidang = @jenis_sidang
                LEFT JOIN dbo.Berkas_Pendaftaran bp ON bp.nim = m.nim AND bp.jenis_sidang = @jenis_sidang
                ${countWhere}
            `),
            facetsReq.query(`
                SELECT
                    m.prodi,
                    m.tahun_masuk,
                    COALESCE(ss.[status], N'Belum Mengikuti Sidang') AS status_sidang,
                    CASE
                        WHEN LOWER(ISNULL(bp.[status], '')) = 'approve' THEN 'approve'
                        WHEN LOWER(ISNULL(bp.[status], '')) = 'reject' THEN 'reject'
                        ELSE 'belum_upload'
                    END AS berkas_bucket
                FROM dbo.Mahasiswa m
                LEFT JOIN dbo.Status_Sidang ss ON ss.nim = m.nim AND ss.jenis_sidang = @jenis_sidang
                LEFT JOIN dbo.Berkas_Pendaftaran bp ON bp.nim = m.nim AND bp.jenis_sidang = @jenis_sidang
            `),
            pool.request().query(`SELECT nip, nama FROM dbo.Dosen ORDER BY nama ASC`)
        ]);

        const total = Number(countRes.recordset[0]?.total || 0);
        const lastPage = Math.max(1, Math.ceil(total / per_page));
        const safePage = Math.min(page, lastPage);
        const offset = (safePage - 1) * per_page;

        // Hitung facets (opsi unik & jumlah masing-masing) dari seluruh mahasiswa pada tahap ini
        const prodiSet = new Set();
        const angkatanSet = new Set();
        const statusCounts = {};
        const berkasCounts = { approve: 0, reject: 0, belum_upload: 0 };

        for (const r of facetRowsRes.recordset) {
            if (r.prodi) prodiSet.add(r.prodi);
            if (r.tahun_masuk) angkatanSet.add(Number(r.tahun_masuk));
            statusCounts[r.status_sidang] = (statusCounts[r.status_sidang] || 0) + 1;
            berkasCounts[r.berkas_bucket] = (berkasCounts[r.berkas_bucket] || 0) + 1;
        }

        const expectedStatuses =
            jenisSidang === 'Sempro'
                ? ['Belum Mengikuti Sidang', 'Sedang Mengikuti Sempro', 'Lulus Sidang Sempro', 'Tidak Lulus Sidang Sempro']
                : ['Belum Mengikuti Sidang', 'Sedang Mengikuti Sidang Akhir', 'Lulus Sidang Akhir', 'Tidak Lulus Sidang Akhir'];

        const statusOptions = expectedStatuses.map((s) => ({
            value: s,
            count: statusCounts[s] || 0
        }));

        const meta = {
            current_page: safePage,
            per_page,
            total,
            last_page: lastPage,
            facets: {
                prodis: Array.from(prodiSet).sort((a, b) => a.localeCompare(b)),
                angkatans: Array.from(angkatanSet).sort((a, b) => b - a),
                statuses: statusOptions,
                berkas_statuses: [
                    { value: 'approve', label: 'Approved', count: berkasCounts.approve },
                    { value: 'reject', label: 'Rejected', count: berkasCounts.reject },
                    { value: 'belum_upload', label: 'Belum Upload', count: berkasCounts.belum_upload }
                ],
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
                COALESCE(ss.[status], N'Belum Mengikuti Sidang') AS status_sidang,
                bp.[status] AS status_berkas,
                ss.tanggal_diperbarui
            FROM dbo.Mahasiswa m
            LEFT JOIN dbo.Status_Sidang ss ON ss.nim = m.nim AND ss.jenis_sidang = @jenis_sidang
            LEFT JOIN dbo.Berkas_Pendaftaran bp ON bp.nim = m.nim AND bp.jenis_sidang = @jenis_sidang
            ${dataWhere}
            ORDER BY m.nim ASC
            OFFSET @offset ROWS FETCH NEXT @per_page ROWS ONLY
        `);

        if (mhsRes.recordset.length === 0) {
            return { data: [], meta };
        }

        const pageNims = mhsRes.recordset.map((m) => m.nim);
        const bindNimList = (req) => {
            const ph = pageNims.map((n, idx) => {
                const name = `nim_${idx}`;
                req.input(name, sql.VarChar(15), n);
                return `@${name}`;
            });
            return ph.join(', ');
        };

        const pembReq = pool.request();
        const pembNimPh = bindNimList(pembReq);

        const pengujiReq = pool.request();
        pengujiReq.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
        const pengujiNimPh = bindNimList(pengujiReq);

        const detailReq = pool.request();
        detailReq.input('jenis_nilai', sql.NVarChar(20), targetJenisNilai);
        const detailNimPh = bindNimList(detailReq);

        const [pembRes, pengujiRes, detailRes] = await Promise.all([
            pembReq.query(`
                SELECT p.nim, p.nip, d.nama AS nama_dosen, p.tanggal_pengajuan
                FROM dbo.Pembimbing p
                JOIN dbo.Dosen d ON p.nip = d.nip
                WHERE p.[status] = N'Disetujui' AND p.nim IN (${pembNimPh})
                ORDER BY p.nim ASC, p.tanggal_pengajuan ASC, p.nip ASC
            `),
            pengujiReq.query(`
                SELECT j.nim, m.nip, d.nama AS nama_dosen
                FROM dbo.Jadwal j
                JOIN dbo.Menguji m ON m.id_jadwal = j.id_jadwal
                JOIN dbo.Dosen d ON m.nip = d.nip
                WHERE j.jenis_sidang = @jenis_sidang AND j.nim IN (${pengujiNimPh})
                ORDER BY j.nim ASC, m.nip ASC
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

        const pembMap = new Map();
        for (const row of pembRes.recordset) {
            if (!pembMap.has(row.nim)) pembMap.set(row.nim, []);
            pembMap.get(row.nim).push(row);
        }

        const pengujiMap = new Map();
        for (const row of pengujiRes.recordset) {
            if (!pengujiMap.has(row.nim)) pengujiMap.set(row.nim, []);
            pengujiMap.get(row.nim).push(row);
        }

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

            for (const p of pembMap.get(mhs.nim) || []) {
                dosenByNip.set(p.nip, {
                    nip: p.nip,
                    nama_dosen: p.nama_dosen,
                    peran: 'Pembimbing',
                    nilai: studentScores.has(p.nip) ? studentScores.get(p.nip).nilai : null
                });
            }

            for (const pg of pengujiMap.get(mhs.nim) || []) {
                if (dosenByNip.has(pg.nip)) {
                    dosenByNip.get(pg.nip).peran = 'Pembimbing & Penguji';
                } else {
                    dosenByNip.set(pg.nip, {
                        nip: pg.nip,
                        nama_dosen: pg.nama_dosen,
                        peran: 'Penguji',
                        nilai: studentScores.has(pg.nip) ? studentScores.get(pg.nip).nilai : null
                    });
                }
            }

            for (const [nip, sc] of studentScores.entries()) {
                if (!dosenByNip.has(nip)) {
                    dosenByNip.set(nip, {
                        nip,
                        nama_dosen: sc.nama_dosen,
                        peran: 'Penilai',
                        nilai: sc.nilai
                    });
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
                status_berkas: mhs.status_berkas || null,
                status: mhs.status_sidang,
                tanggal_diperbarui: mhs.tanggal_diperbarui || null,
                dosen_slots: dosenSlots,
                rata_rata: rataRata
            };
        });

        return { data, meta };
    }

    /**
     * Memperbarui Status_Sidang mahasiswa saat SuperAdmin menekan tombol Lulus / Tidak Lulus.
     */
    async updateStatusSidang({ nim, jenisSidang, keputusan }) {
        const nextStatus = STATUS_SIDANG_OUTCOME[jenisSidang]?.[keputusan];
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
            let savedRow;

            if (curRes.recordset.length === 0) {
                const insReq = new sql.Request(transaction);
                insReq.input('nim', sql.VarChar(15), nim);
                insReq.input('jenis_sidang', sql.NVarChar(20), jenisSidang);
                insReq.input('status', sql.NVarChar(50), nextStatus);
                const insRes = await insReq.query(`
                    INSERT INTO dbo.Status_Sidang (nim, jenis_sidang, [status], tanggal_diperbarui)
                    OUTPUT INSERTED.nim, INSERTED.jenis_sidang, INSERTED.[status], INSERTED.tanggal_diperbarui
                    VALUES (@nim, @jenis_sidang, @status, SYSDATETIME())
                `);
                savedRow = insRes.recordset[0];
            } else {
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
                savedRow = updRes.recordset[0];
            }

            await transaction.commit();
            txStarted = false;

            return {
                outcome: 'SUCCESS',
                nama: mhsRes.recordset[0].nama,
                previousStatus: prevStatus,
                record: savedRow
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
