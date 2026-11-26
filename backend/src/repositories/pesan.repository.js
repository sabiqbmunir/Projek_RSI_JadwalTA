const { getPool, getSql } = require('../config/database');

class PesanRepository {
    /**
     * Ambil daftar pesan masuk & keluar untuk akun tertentu
     */
    async getMessagesForUser({ userRole, userId }) {
        const pool = await getPool();
        const sql = getSql();

        const req = pool.request();
        req.input('userRole', sql.VarChar(20), userRole);
        req.input('userId', sql.VarChar(30), String(userId));

        const res = await req.query(`
            SELECT
                p.id_pesan,
                p.pengirim_role,
                p.pengirim_id,
                p.penerima_role,
                p.penerima_id,
                p.header,
                p.isi_pesan,
                p.status_dibaca,
                p.tanggal_kirim,
                COALESCE(ma_s.nama, d_s.nama, a_s.nama, p.pengirim_id) AS pengirim_nama,
                COALESCE(ma_s.email, d_s.email, a_s.email, '') AS pengirim_email,
                COALESCE(ma_r.nama, d_r.nama, a_r.nama, p.penerima_id) AS penerima_nama,
                COALESCE(ma_r.email, d_r.email, a_r.email, '') AS penerima_email
            FROM Pesan p
            LEFT JOIN Mahasiswa ma_s
                ON p.pengirim_role = 'mahasiswa' AND p.pengirim_id = ma_s.nim
            LEFT JOIN Dosen d_s
                ON p.pengirim_role = 'dosen' AND p.pengirim_id = d_s.nip
            LEFT JOIN Admin_Dosen_TA a_s
                ON p.pengirim_role = 'admin' AND p.pengirim_id = CAST(a_s.id_admin AS VARCHAR(30))
            LEFT JOIN Mahasiswa ma_r
                ON p.penerima_role = 'mahasiswa' AND p.penerima_id = ma_r.nim
            LEFT JOIN Dosen d_r
                ON p.penerima_role = 'dosen' AND p.penerima_id = d_r.nip
            LEFT JOIN Admin_Dosen_TA a_r
                ON p.penerima_role = 'admin' AND p.penerima_id = CAST(a_r.id_admin AS VARCHAR(30))
            WHERE (p.penerima_role = @userRole AND p.penerima_id = @userId)
               OR (p.pengirim_role = @userRole AND p.pengirim_id = @userId)
            ORDER BY p.tanggal_kirim DESC, p.id_pesan DESC
        `);

        return res.recordset;
    }

    /**
     * Ambil daftar kontak email terdaftar di database (Admin, Dosen, Mahasiswa)
     */
    async getAllContacts({ excludeRole, excludeId }) {
        const pool = await getPool();
        const sql = getSql();

        const req = pool.request();
        req.input('excludeRole', sql.VarChar(20), excludeRole);
        req.input('excludeId', sql.VarChar(30), String(excludeId));

        const res = await req.query(`
            SELECT role_type, user_id, nama, email
            FROM (
                SELECT 'admin' AS role_type, CAST(id_admin AS VARCHAR(30)) AS user_id, nama, email
                FROM Admin_Dosen_TA
                UNION ALL
                SELECT 'dosen' AS role_type, nip AS user_id, nama, email
                FROM Dosen
                UNION ALL
                SELECT 'mahasiswa' AS role_type, nim AS user_id, nama, email
                FROM Mahasiswa
            ) AS contacts
            WHERE NOT (role_type = @excludeRole AND user_id = @excludeId)
            ORDER BY
                CASE role_type
                    WHEN 'admin' THEN 1
                    WHEN 'dosen' THEN 2
                    ELSE 3
                END,
                nama ASC
        `);

        return res.recordset;
    }

    /**
     * Simpan pesan baru ke tabel Pesan
     */
    async createMessage({
        pengirimRole,
        pengirimId,
        penerimaRole,
        penerimaId,
        header,
        isiPesan
    }) {
        const pool = await getPool();
        const sql = getSql();

        const req = pool.request();
        req.input('pengirim_role', sql.VarChar(20), pengirimRole);
        req.input('pengirim_id', sql.VarChar(30), String(pengirimId));
        req.input('penerima_role', sql.VarChar(20), penerimaRole);
        req.input('penerima_id', sql.VarChar(30), String(penerimaId));
        req.input('header', sql.NVarChar(150), header);
        req.input('isi_pesan', sql.NVarChar(sql.MAX), isiPesan);

        const res = await req.query(`
            INSERT INTO Pesan (
                pengirim_role,
                pengirim_id,
                penerima_role,
                penerima_id,
                header,
                isi_pesan,
                status_dibaca,
                tanggal_kirim
            )
            OUTPUT INSERTED.*
            VALUES (
                @pengirim_role,
                @pengirim_id,
                @penerima_role,
                @penerima_id,
                @header,
                @isi_pesan,
                0,
                GETDATE()
            )
        `);

        return res.recordset[0];
    }

    /**
     * Tandai pesan sebagai sudah dibaca oleh penerima
     */
    async markAsRead({ idPesan, userRole, userId }) {
        const pool = await getPool();
        const sql = getSql();

        const req = pool.request();
        req.input('id_pesan', sql.Int, idPesan);
        req.input('userRole', sql.VarChar(20), userRole);
        req.input('userId', sql.VarChar(30), String(userId));

        const res = await req.query(`
            UPDATE Pesan
            SET status_dibaca = 1
            WHERE id_pesan = @id_pesan
              AND penerima_role = @userRole
              AND penerima_id = @userId
        `);

        return res.rowsAffected[0] > 0;
    }
}

module.exports = new PesanRepository();
