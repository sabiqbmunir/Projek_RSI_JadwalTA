const swaggerSpec = {
    openapi: '3.0.3',
    info: {
        title: 'Sistem Informasi Penjadwalan Tugas Akhir API',
        version: '1.0.0',
        description:
            'Dokumentasi & interactive testing API untuk Sistem Informasi Penjadwalan Tugas Akhir (UNS). ' +
            'Gunakan endpoint **POST /api/v1/auth/login** untuk mendapatkan JWT token, lalu klik tombol **Authorize** di kanan atas dan tempel token Anda.'
    },
    servers: [
        {
            url: '/',
            description: 'Server Aktif Saat Ini'
        },
        {
            url: 'http://localhost:3000',
            description: 'Local Backend Server'
        }
    ],
    tags: [
        { name: 'Health', description: 'Status & kesehatan server API' },
        { name: 'Autentikasi', description: 'Login, registrasi, profil aktif, dan logout' },
        { name: 'Pengguna (Dosen & Mahasiswa)', description: 'Daftar dosen pembimbing dan daftar mahasiswa' },
        { name: 'Bimbingan TA', description: 'Pengajuan pembimbing, auto-approve kuota 10, approval Tabel 2, dan pembatalan' },
        { name: 'Pesan Internal', description: 'Pesan antar-akun di aplikasi (inbox/outbox dikelola oleh database, tanpa notifikasi email)' },
        { name: 'Penjadwalan Otomatis', description: 'Generate otomatis & daftar jadwal Sempro / Sidang TA' },
        { name: 'Dokumen Mahasiswa & Rekognisi', description: 'Upload, lihat/unduh, dan hapus dokumen PDF/DOC/DOCX di folder uploads server' },
        { name: 'Nilai & Kelulusan Sidang', description: 'Rekap nilai dosen per tahap sidang & keputusan Lulus/Tidak Lulus ke Status_Sidang (SuperAdmin)' },
        { name: 'Audit Log (Admin)', description: 'Riwayat aktivitas sistem & slicer khusus SuperAdmin' }
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'Masukkan JWT token hasil dari /api/v1/auth/login (tanpa kata Bearer)'
            }
        },
        schemas: {
            LoginInput: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                    email: { type: 'string', format: 'email', example: 'dwi@gmail.com' },
                    password: { type: 'string', example: 'Password123!' }
                }
            },
            ForgotPasswordInput: {
                type: 'object',
                required: ['email'],
                properties: {
                    email: { type: 'string', format: 'email', example: 'sabiq@student.uns.ac.id' }
                }
            },
            ResetPasswordInput: {
                type: 'object',
                required: ['token', 'password'],
                properties: {
                    token: { type: 'string', example: 'xyz987abc123...' },
                    password: { type: 'string', minLength: 8, example: 'PasswordBaru123!' }
                }
            },
            RegisterMahasiswaInput: {
                type: 'object',
                required: ['nim', 'nama', 'email', 'password', 'prodi', 'tahun_masuk'],
                properties: {
                    nim: { type: 'string', example: 'L0225100' },
                    nama: { type: 'string', example: 'Mahasiswa Uji' },
                    email: { type: 'string', format: 'email', example: 'mhs.uji@student.uns.ac.id' },
                    password: { type: 'string', minLength: 8, example: 'Password123!' },
                    prodi: { type: 'string', example: 'S1 Informatika' },
                    tahun_masuk: { type: 'integer', example: 2025 },
                    judul: { type: 'string', nullable: true, example: 'Sistem Penjadwalan TA Berbasis Web' }
                }
            },
            RegisterDosenInput: {
                type: 'object',
                required: ['nip', 'nama', 'email', 'password'],
                properties: {
                    nip: { type: 'string', example: '198801012015011001' },
                    nama: { type: 'string', example: 'Dr. Dosen Uji, M.Kom.' },
                    email: { type: 'string', format: 'email', example: 'dosen.uji@staff.uns.ac.id' },
                    password: { type: 'string', minLength: 8, example: 'Password123!' },
                    kepakaran: { type: 'string', nullable: true, example: 'Rekayasa Perangkat Lunak' }
                }
            },
            RegisterUniversalInput: {
                type: 'object',
                required: ['role', 'nama', 'email', 'password'],
                properties: {
                    role: { type: 'string', enum: ['mahasiswa', 'dosen'], example: 'mahasiswa' },
                    nim: { type: 'string', example: 'L0225101' },
                    nip: { type: 'string', example: '198801012015011002' },
                    nama: { type: 'string', example: 'Pengguna Baru' },
                    email: { type: 'string', format: 'email', example: 'baru@student.uns.ac.id' },
                    password: { type: 'string', example: 'Password123!' },
                    prodi: { type: 'string', example: 'S1 Informatika' },
                    tahun_masuk: { type: 'integer', example: 2025 },
                    judul: { type: 'string', example: 'Judul Skripsi' },
                    kepakaran: { type: 'string', example: 'Data Science' }
                }
            },
            AjukanBimbinganInput: {
                type: 'object',
                required: ['nip'],
                properties: {
                    nip: { type: 'string', example: '1234567890', description: 'NIP dosen pembimbing tujuan' }
                }
            },
            BatalkanBimbinganInput: {
                type: 'object',
                required: ['tanggal', 'alasan'],
                properties: {
                    tanggal: { type: 'string', format: 'date', example: '2026-11-26' },
                    alasan: { type: 'string', example: 'Topik penelitian belum sesuai bidang kepakaran.' }
                }
            },
            KirimPesanInput: {
                type: 'object',
                required: ['penerima_email', 'header', 'isi_pesan'],
                properties: {
                    penerima_email: { type: 'string', format: 'email', example: 'fauzi@gmail.com' },
                    header: { type: 'string', maxLength: 150, example: 'Jadwal Bimbingan Minggu Ini' },
                    isi_pesan: { type: 'string', example: 'Silakan kirim draft bab 1 sebelum hari Jumat.' }
                }
            },
            StandardResponse: {
                type: 'object',
                properties: {
                    status: { type: 'string', example: 'success' },
                    data: { nullable: true },
                    message: { type: 'string', example: 'Berhasil' },
                    errors: { type: 'array', items: {} }
                }
            }
        }
    },
    paths: {
        '/api/v1/health': {
            get: {
                tags: ['Health'],
                summary: 'Cek status API & koneksi database',
                responses: {
                    200: { description: 'API beroperasi normal' }
                }
            }
        },
        '/api/v1/auth/login': {
            post: {
                tags: ['Autentikasi'],
                summary: 'Login akun (Mahasiswa, Dosen, atau Admin Divisi TA)',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/LoginInput' }
                        }
                    }
                },
                responses: {
                    200: { description: 'Login berhasil dan mengembalikan JWT token' },
                    401: { description: 'Email atau kata sandi tidak valid' }
                }
            }
        },
        '/api/v1/auth/register/mahasiswa': {
            post: {
                tags: ['Autentikasi'],
                summary: 'Registrasi akun Mahasiswa baru',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/RegisterMahasiswaInput' }
                        }
                    }
                },
                responses: {
                    201: { description: 'Registrasi mahasiswa berhasil' },
                    409: { description: 'Email atau NIM sudah terdaftar' },
                    422: { description: 'Validasi input gagal' }
                }
            }
        },
        '/api/v1/auth/register/dosen': {
            post: {
                tags: ['Autentikasi'],
                summary: 'Registrasi akun Dosen baru',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/RegisterDosenInput' }
                        }
                    }
                },
                responses: {
                    201: { description: 'Registrasi dosen berhasil' },
                    409: { description: 'Email atau NIP sudah terdaftar' },
                    422: { description: 'Validasi input gagal' }
                }
            }
        },
        '/api/v1/auth/register': {
            post: {
                tags: ['Autentikasi'],
                summary: 'Registrasi universal berdasarkan field role',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/RegisterUniversalInput' }
                        }
                    }
                },
                responses: {
                    201: { description: 'Registrasi berhasil' }
                }
            }
        },
        '/api/v1/auth/me': {
            get: {
                tags: ['Autentikasi'],
                summary: 'Ambil profil pengguna yang sedang login',
                security: [{ bearerAuth: [] }],
                responses: {
                    200: { description: 'Profil pengguna berhasil diambil' },
                    401: { description: 'Token tidak valid / belum login' }
                }
            }
        },
        '/api/v1/auth/logout': {
            post: {
                tags: ['Autentikasi'],
                summary: 'Logout dan catat ke audit log',
                security: [{ bearerAuth: [] }],
                responses: {
                    200: { description: 'Logout berhasil' },
                    401: { description: 'Token tidak valid' }
                }
            }
        },
        '/api/v1/auth/forgot-password': {
            post: {
                tags: ['Autentikasi'],
                summary: 'Verifikasi email di database & kirim pesan konfirmasi reset password',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/ForgotPasswordInput' }
                        }
                    }
                },
                responses: {
                    200: { description: 'Email valid dan konfirmasi dikirim' },
                    404: { description: 'Email tidak valid / tidak terdaftar di database' }
                }
            }
        },
        '/api/v1/auth/reset-password/confirm': {
            get: {
                tags: ['Autentikasi'],
                summary: 'HTTP GET dari tombol konfirmasi email: hapus password lama & redirect ke /lupa-password',
                parameters: [
                    { name: 'token', in: 'query', required: true, schema: { type: 'string' } }
                ],
                responses: {
                    302: { description: 'Redirect ke frontend /lupa-password?token=...&confirmed=1' }
                }
            }
        },
        '/api/v1/auth/reset-password/verify': {
            get: {
                tags: ['Autentikasi'],
                summary: 'Verifikasi token reset password sudah dikonfirmasi',
                parameters: [
                    { name: 'token', in: 'query', required: true, schema: { type: 'string' } }
                ],
                responses: {
                    200: { description: 'Token valid' },
                    400: { description: 'Token tidak valid atau kedaluwarsa' }
                }
            }
        },
        '/api/v1/auth/reset-password/complete': {
            post: {
                tags: ['Autentikasi'],
                summary: 'Simpan password baru setelah user klik konfirmasi',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/ResetPasswordInput' }
                        }
                    }
                },
                responses: {
                    200: { description: 'Kata sandi baru berhasil disimpan' },
                    400: { description: 'Token tidak valid / kedaluwarsa' }
                }
            }
        },
        '/api/v1/dosen': {
            get: {
                tags: ['Pengguna (Dosen & Mahasiswa)'],
                summary: 'Daftar dosen pembimbing beserta jumlah bimbingan aktif (Tabel 1)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
                    { name: 'per_page', in: 'query', schema: { type: 'integer', default: 15 } },
                    { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Cari berdasarkan nama atau NIP' }
                ],
                responses: {
                    200: { description: 'Daftar dosen berhasil diambil' },
                    401: { description: 'Belum login' }
                }
            }
        },
        '/api/v1/dosen/{nip}/kepakaran': {
            post: {
                tags: ['Pengguna (Dosen & Mahasiswa)'],
                summary: 'Tambah bidang kepakaran untuk dosen pembimbing (khusus SuperAdmin)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'nip', in: 'path', required: true, schema: { type: 'string' }, example: '198501012010011001' }
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['kepakaran'],
                                properties: {
                                    kepakaran: {
                                        type: 'array',
                                        items: {
                                            type: 'string',
                                            enum: ['ISHC', 'CSE', 'DIKE', 'Cyber Security', 'Enterprise Architecture']
                                        },
                                        example: ['Cyber Security', 'DIKE']
                                    }
                                }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Bidang kepakaran berhasil ditambahkan' },
                    403: { description: 'Hanya dapat diakses oleh SuperAdmin' },
                    404: { description: 'Dosen tidak ditemukan' },
                    422: { description: 'Validasi kepakaran gagal' }
                }
            }
        },
        '/api/v1/mahasiswa': {
            get: {
                tags: ['Pengguna (Dosen & Mahasiswa)'],
                summary: 'Daftar mahasiswa (khusus Admin & SuperAdmin)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
                    { name: 'per_page', in: 'query', schema: { type: 'integer', default: 15 } },
                    { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Cari berdasarkan nama atau NIM' }
                ],
                responses: {
                    200: { description: 'Daftar mahasiswa berhasil diambil' },
                    403: { description: 'Akses ditolak (bukan Admin/SuperAdmin)' }
                }
            }
        },
        '/api/v1/bimbingan/saya': {
            get: {
                tags: ['Bimbingan TA'],
                summary: 'Lihat daftar pengajuan pembimbing milik mahasiswa login',
                security: [{ bearerAuth: [] }],
                responses: {
                    200: { description: 'Daftar pengajuan bimbingan berhasil diambil' },
                    403: { description: 'Hanya untuk peran Mahasiswa (User)' }
                }
            }
        },
        '/api/v1/bimbingan/ajukan': {
            post: {
                tags: ['Bimbingan TA'],
                summary: 'Kirim pengajuan dosen pembimbing (otomatis ke Tabel 1 jika <= 10, atau Tabel 2 jika sudah 10)',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/AjukanBimbinganInput' }
                        }
                    }
                },
                responses: {
                    201: { description: 'Pengajuan berhasil disimpan' },
                    400: { description: 'Batas maksimal 2 pengajuan tercapai' },
                    409: { description: 'Sudah pernah mengajukan ke dosen ini' }
                }
            }
        },
        '/api/v1/bimbingan/dosen': {
            get: {
                tags: ['Bimbingan TA'],
                summary: 'Lihat Tabel 1 (disetujui) dan Tabel 2 (menunggu) milik dosen login',
                security: [{ bearerAuth: [] }],
                responses: {
                    200: { description: 'Daftar mahasiswa bimbingan berhasil diambil' },
                    403: { description: 'Khusus Dosen / Admin' }
                }
            }
        },
        '/api/v1/bimbingan/dosen/{nim}/terima': {
            patch: {
                tags: ['Bimbingan TA'],
                summary: 'Approve mahasiswa dari Tabel 2 agar masuk ke Tabel 1',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'nim', in: 'path', required: true, schema: { type: 'string' }, example: 'L0225090' }
                ],
                responses: {
                    200: { description: 'Persetujuan mahasiswa diterima' },
                    404: { description: 'Permohonan mahasiswa tidak ditemukan' }
                }
            }
        },
        '/api/v1/bimbingan/dosen/{nim}/batal': {
            post: {
                tags: ['Bimbingan TA'],
                summary: 'Batalkan bimbingan mahasiswa dari Tabel 1 dengan tanggal & alasan',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'nim', in: 'path', required: true, schema: { type: 'string' }, example: 'L0225090' }
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/BatalkanBimbinganInput' }
                        }
                    }
                },
                responses: {
                    200: { description: 'Pembatalan bimbingan berhasil diproses' },
                    404: { description: 'Mahasiswa bimbingan aktif tidak ditemukan' }
                }
            }
        },
        '/api/v1/pesan': {
            get: {
                tags: ['Pesan & Email'],
                summary: 'Ambil kotak masuk (inbox) dan pesan terkirim (sent) akun aktif',
                security: [{ bearerAuth: [] }],
                responses: {
                    200: { description: 'Daftar pesan berhasil diambil' }
                }
            },
            post: {
                tags: ['Pesan & Email'],
                summary: 'Kirim pesan antar-akun (simpan ke tabel Pesan + kirim notifikasi email SMTP)',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/KirimPesanInput' }
                        }
                    }
                },
                responses: {
                    201: { description: 'Pesan berhasil dikirim' },
                    404: { description: 'Email penerima tidak terdaftar di database' }
                }
            }
        },
        '/api/v1/pesan/kontak': {
            get: {
                tags: ['Pesan & Email'],
                summary: 'Ambil daftar email pengguna terdaftar di database (Admin, Dosen, Mahasiswa)',
                security: [{ bearerAuth: [] }],
                responses: {
                    200: { description: 'Daftar kontak berhasil diambil' }
                }
            }
        },
        '/api/v1/pesan/{id}/baca': {
            patch: {
                tags: ['Pesan & Email'],
                summary: 'Tandai pesan masuk sebagai sudah dibaca',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 }
                ],
                responses: {
                    200: { description: 'Status dibaca diperbarui' },
                    404: { description: 'Pesan tidak ditemukan' }
                }
            }
        },
        '/api/v1/jadwal': {
            get: {
                tags: ['Penjadwalan Otomatis'],
                summary: 'Ambil daftar jadwal Sempro / Sidang TA tersimpan di database',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'jenis_sidang', in: 'query', schema: { type: 'string', enum: ['Sempro', 'Sidang TA'] } },
                    { name: 'mine', in: 'query', schema: { type: 'boolean' }, description: 'Filter jadwal milik akun login saja' }
                ],
                responses: {
                    200: { description: 'Daftar jadwal berhasil diambil' }
                }
            }
        },
        '/api/v1/jadwal/generate': {
            post: {
                tags: ['Penjadwalan Otomatis'],
                summary: 'Generate jadwal otomatis berdasarkan kepakaran & ketersediaan dosen (SuperAdmin)',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['tanggalMulai'],
                                properties: {
                                    tanggalMulai: { type: 'string', format: 'date', example: '2026-12-07' },
                                    jumlahHari: { type: 'integer', default: 5 },
                                    dryRun: { type: 'boolean', default: true }
                                }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Hasil penjadwalan (preview dryRun atau tersimpan ke DB)' },
                    403: { description: 'Hanya dapat diakses oleh SuperAdmin' }
                }
            }
        },
        '/api/v1/admin/audit-logs': {
            get: {
                tags: ['Audit Log (Admin)'],
                summary: 'Ambil riwayat audit log dengan slicer & pagination (khusus SuperAdmin)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
                    { name: 'per_page', in: 'query', schema: { type: 'integer', default: 15 } },
                    { name: 'email', in: 'query', schema: { type: 'string' }, description: 'Filter partial email pengguna' },
                    { name: 'aksi', in: 'query', schema: { type: 'string' }, description: 'Filter jenis_aksi (bisa pisah koma)' },
                    { name: 'target', in: 'query', schema: { type: 'string' }, description: 'Filter tabel_target (bisa pisah koma)' },
                    { name: 'start_date', in: 'query', schema: { type: 'string', format: 'date' }, description: 'Tanggal awal (YYYY-MM-DD)' },
                    { name: 'end_date', in: 'query', schema: { type: 'string', format: 'date' }, description: 'Tanggal akhir (YYYY-MM-DD)' }
                ],
                responses: {
                    200: { description: 'Audit log berhasil diambil' },
                    403: { description: 'Hanya dapat diakses oleh SuperAdmin' }
                }
            }
        },
        '/api/v1/dokumen/pendaftaran': {
            get: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Daftar dokumen pendaftaran mahasiswa (disaring otomatis sesuai peran)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'jenis_sidang', in: 'query', schema: { type: 'string', enum: ['Sempro', 'Sidang TA'] } },
                    { name: 'jenis_dokumen', in: 'query', schema: { type: 'string' } },
                    { name: 'nim', in: 'query', schema: { type: 'string' }, description: 'Opsional untuk SuperAdmin / Dosen' }
                ],
                responses: {
                    200: { description: 'Daftar dokumen pendaftaran berhasil diambil' }
                }
            },
            post: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Upload dokumen pendaftaran (PDF/DOC/DOCX) ke uploads/dokumen_mahasiswa/',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'multipart/form-data': {
                            schema: {
                                type: 'object',
                                required: ['file', 'jenis_sidang', 'jenis_dokumen'],
                                properties: {
                                    file: { type: 'string', format: 'binary' },
                                    jenis_sidang: { type: 'string', enum: ['Sempro', 'Sidang TA'], example: 'Sempro' },
                                    jenis_dokumen: { type: 'string', example: 'Berkas Pendaftaran' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    201: { description: 'Dokumen berhasil diunggah ke folder server & dicatat ke SQL Server' },
                    422: { description: 'Validasi ekstensi, MIME type, signature, atau field gagal' }
                }
            }
        },
        '/api/v1/dokumen/pendaftaran/{id}/file': {
            get: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Preview inline (PDF) atau download (PDF/DOC/DOCX) dokumen pendaftaran',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
                    {
                        name: 'jenis_sidang',
                        in: 'query',
                        required: true,
                        schema: { type: 'string', enum: ['Sempro', 'Sidang TA'] },
                        description: 'Menentukan tabel target (Dokumen_Pendaftaran_Sempro atau Dokumen_Pendaftaran_SidangTA)'
                    },
                    { name: 'mode', in: 'query', schema: { type: 'string', enum: ['inline', 'download'] } }
                ],
                responses: {
                    200: { description: 'Stream file dokumen dari folder uploads' },
                    400: { description: 'Parameter query jenis_sidang kosong atau tidak valid' },
                    403: { description: 'Tidak berwenang mengakses dokumen mahasiswa lain' },
                    404: { description: 'Dokumen atau file fisik tidak ditemukan' }
                }
            }
        },
        '/api/v1/dokumen/pendaftaran/{id}': {
            delete: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Hapus dokumen pendaftaran beserta file fisik di server',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
                    {
                        name: 'jenis_sidang',
                        in: 'query',
                        required: true,
                        schema: { type: 'string', enum: ['Sempro', 'Sidang TA'] },
                        description: 'Menentukan tabel target (Dokumen_Pendaftaran_Sempro atau Dokumen_Pendaftaran_SidangTA)'
                    }
                ],
                responses: {
                    200: { description: 'Dokumen & metadata berhasil dihapus' },
                    400: { description: 'Parameter query jenis_sidang kosong atau tidak valid' },
                    403: { description: 'Tidak berwenang menghapus dokumen' },
                    404: { description: 'Dokumen tidak ditemukan' }
                }
            }
        },
        '/api/v1/dokumen/pendaftaran/{id}/status': {
            patch: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Approve atau Reject status dokumen pendaftaran & sinkronkan status berkas induk (Sempro / Sidang TA) (khusus SuperAdmin)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'ID dokumen (id_dokumen pada tabel jenis sidang terkait)' },
                    {
                        name: 'jenis_sidang',
                        in: 'query',
                        required: false,
                        schema: { type: 'string', enum: ['Sempro', 'Sidang TA'] },
                        description: 'Wajib dikirim via query atau body (jenis_sidang)'
                    }
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['status'],
                                properties: {
                                    status: { type: 'string', enum: ['approve', 'reject'], example: 'approve' },
                                    jenis_sidang: { type: 'string', enum: ['Sempro', 'Sidang TA'], example: 'Sempro' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Status dokumen & status berkas induk (Berkas_Pendaftaran_Sempro / Berkas_Pendaftaran_SidangTA) berhasil diperbarui' },
                    400: { description: 'Parameter jenis_sidang kosong, tidak valid, atau bentrok antara body & query' },
                    403: { description: 'Hanya dapat diakses oleh SuperAdmin' },
                    404: { description: 'Dokumen pendaftaran tidak ditemukan' },
                    422: { description: 'Nilai status tidak valid' }
                }
            }
        },
        '/api/v1/jadwal-rekognisi': {
            get: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Daftar jadwal rekognisi (admin: semua; dosen: tugasnya; mahasiswa: dokumennya)',
                security: [{ bearerAuth: [] }],
                responses: { 200: { description: 'Daftar jadwal rekognisi berhasil diambil' } }
            },
            post: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Tugaskan dosen penilai beserta tanggal mulai dan deadline (khusus SuperAdmin)',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['id_rekognisi', 'nip', 'tanggal_mulai', 'deadline'],
                                properties: {
                                    id_rekognisi: { type: 'integer', example: 1 },
                                    nip: { type: 'string' },
                                    tanggal_mulai: { type: 'string', format: 'date' },
                                    deadline: { type: 'string', format: 'date' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    201: { description: 'Dosen penilai berhasil ditugaskan' },
                    409: { description: 'Dokumen sudah dijadwalkan atau sudah diputuskan' },
                    422: { description: 'Data tidak valid' }
                }
            }
        },
        '/api/v1/jadwal-rekognisi/{id}': {
            put: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Ubah dosen penilai, tanggal mulai, atau deadline (khusus SuperAdmin)',
                security: [{ bearerAuth: [] }],
                parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['nip', 'tanggal_mulai', 'deadline'],
                                properties: {
                                    nip: { type: 'string' },
                                    tanggal_mulai: { type: 'string', format: 'date' },
                                    deadline: { type: 'string', format: 'date' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Jadwal rekognisi berhasil diperbarui' },
                    409: { description: 'Sudah dinilai dosen atau sudah diputuskan' }
                }
            },
            delete: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Hapus jadwal yang belum dinilai (khusus SuperAdmin)',
                security: [{ bearerAuth: [] }],
                parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
                responses: { 200: { description: 'Jadwal rekognisi berhasil dihapus' } }
            }
        },
        '/api/v1/jadwal-rekognisi/{id}/penilaian': {
            patch: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Isi hasil penilaian rekognisi (khusus dosen yang ditugaskan)',
                security: [{ bearerAuth: [] }],
                parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['hasil'],
                                properties: {
                                    hasil: { type: 'string', enum: ['Layak', 'Tidak Layak'] },
                                    catatan: { type: 'string', description: 'Wajib bila Tidak Layak' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Penilaian berhasil disimpan' },
                    404: { description: 'Jadwal tidak ada atau bukan tugas dosen ini' }
                }
            }
        },
        '/api/v1/dokumen/rekognisi': {
            get: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Daftar dokumen rekognisi mahasiswa',
                security: [{ bearerAuth: [] }],
                parameters: [{ name: 'nim', in: 'query', schema: { type: 'string' } }],
                responses: {
                    200: { description: 'Daftar dokumen rekognisi berhasil diambil' }
                }
            },
            post: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Upload dokumen rekognisi (PDF/DOC/DOCX) ke uploads/dokumen_rekognisi/',
                security: [{ bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        'multipart/form-data': {
                            schema: {
                                type: 'object',
                                required: ['file'],
                                properties: {
                                    file: { type: 'string', format: 'binary' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    201: { description: 'Dokumen rekognisi berhasil diunggah' }
                }
            }
        },
        '/api/v1/dokumen/rekognisi/{id}/file': {
            get: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Preview inline (PDF) atau download (PDF/DOC/DOCX) dokumen rekognisi',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
                    { name: 'mode', in: 'query', schema: { type: 'string', enum: ['inline', 'download'] } }
                ],
                responses: {
                    200: { description: 'Stream file dokumen rekognisi' }
                }
            }
        },
        '/api/v1/dokumen/rekognisi/{id}': {
            delete: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Hapus dokumen rekognisi beserta file fisik di server',
                security: [{ bearerAuth: [] }],
                parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
                responses: {
                    200: { description: 'Dokumen rekognisi berhasil dihapus' }
                }
            }
        },
        '/api/v1/dokumen/rekognisi/{id}/status': {
            patch: {
                tags: ['Dokumen Mahasiswa & Rekognisi'],
                summary: 'Approve atau Reject status dokumen Rekognisi (khusus SuperAdmin)',
                security: [{ bearerAuth: [] }],
                parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' }, description: 'ID Rekognisi' }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['status'],
                                properties: {
                                    status: { type: 'string', enum: ['approve', 'reject'], example: 'approve' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Status rekognisi berhasil diperbarui' },
                    403: { description: 'Hanya dapat diakses oleh SuperAdmin' },
                    404: { description: 'Dokumen rekognisi tidak ditemukan' },
                    422: { description: 'Nilai status tidak valid' }
                }
            }
        },
        '/api/v1/nilai/rekap': {
            get: {
                tags: ['Nilai & Kelulusan Sidang'],
                summary: 'Daftar rekap nilai mahasiswa per tahap dengan slicer & pagination (SuperAdmin)',
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: 'jenis_sidang', in: 'query', schema: { type: 'string', enum: ['Sempro', 'Sidang TA'], default: 'Sempro' } },
                    { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
                    { name: 'per_page', in: 'query', schema: { type: 'integer', default: 10 } },
                    { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Cari nama atau NIM mahasiswa' },
                    { name: 'status', in: 'query', schema: { type: 'string' }, description: 'Filter Status_Sidang (pisah koma)' },
                    { name: 'prodi', in: 'query', schema: { type: 'string' }, description: 'Filter program studi (pisah koma)' },
                    { name: 'angkatan', in: 'query', schema: { type: 'string' }, description: 'Filter tahun masuk (pisah koma)' },
                    { name: 'status_berkas', in: 'query', schema: { type: 'string' }, description: 'Filter Berkas_Pendaftaran_Sempro / Berkas_Pendaftaran_SidangTA: approve, reject, belum_upload' },
                    { name: 'dosen', in: 'query', schema: { type: 'string' }, description: 'Filter berdasarkan NIP pembimbing/penguji' }
                ],
                responses: {
                    200: { description: 'Daftar nilai mahasiswa berhasil diambil' },
                    403: { description: 'Hanya dapat diakses oleh SuperAdmin' }
                }
            }
        },
        '/api/v1/nilai/{nim}/status-sidang': {
            patch: {
                tags: ['Nilai & Kelulusan Sidang'],
                summary: 'Update status kelulusan Status_Sidang (Lulus / Tidak Lulus) oleh SuperAdmin',
                security: [{ bearerAuth: [] }],
                parameters: [{ name: 'nim', in: 'path', required: true, schema: { type: 'string' }, example: 'L200220002' }],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['jenis_sidang', 'keputusan'],
                                properties: {
                                    jenis_sidang: { type: 'string', enum: ['Sempro', 'Sidang TA'], example: 'Sempro' },
                                    keputusan: { type: 'string', enum: ['lulus', 'tidak_lulus'], example: 'lulus' }
                                }
                            }
                        }
                    }
                },
                responses: {
                    200: { description: 'Status_Sidang berhasil diperbarui' },
                    403: { description: 'Hanya dapat diakses oleh SuperAdmin' },
                    404: { description: 'Mahasiswa tidak ditemukan' }
                }
            }
        }
    }
};

module.exports = swaggerSpec;
