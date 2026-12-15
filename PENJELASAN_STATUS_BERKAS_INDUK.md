# Penjelasan: Status "Berkas Induk" di Dashboard

## 📋 Apa itu "Berkas Induk"?

**Berkas Induk** adalah **status keseluruhan** dari semua dokumen yang diupload mahasiswa untuk satu jenis sidang (Sempro atau Sidang TA).

Ini adalah **parent status** yang otomatis dihitung berdasarkan status individual setiap dokumen anak.

---

## 🏗️ Struktur Hierarki

```
Berkas Induk (Parent) ← Status keseluruhan
  │
  ├─ Dokumen Pendaftaran 1 (Child)
  ├─ Dokumen Pendaftaran 2 (Child)
  ├─ Dokumen Pendaftaran 3 (Child)
  └─ Dokumen Turnitin (Child)
```

**Contoh Konkret**:
```
Berkas Induk: Rejected ← Status parent (yang Anda lihat)
  │
  ├─ Berkas Pendaftaran: Approved ✓
  ├─ Berkas Recognisi: Rejected ✗
  └─ Berkas Turnitin: Menunggu ⏳
```

---

## 🎯 Logika Status "Berkas Induk"

### Rule 1: Status = **"approve"** (Hijau)

Berkas induk berstatus **"approve"** HANYA jika memenuhi **SEMUA** kondisi berikut:

1. ✅ Minimal ada **1 dokumen Pendaftaran** yang diupload
2. ✅ Minimal ada **1 dokumen Turnitin** yang diupload
3. ✅ **SEMUA** dokumen Pendaftaran berstatus **"approve"**
4. ✅ **SEMUA** dokumen Turnitin berstatus **"approve"**

**Contoh**:
```
Berkas Induk: Approved ✓
  │
  ├─ Berkas Pendaftaran: Approved ✓
  ├─ Berkas Recognisi: Approved ✓
  └─ Berkas Turnitin: Approved ✓
```

### Rule 2: Status = **"reject"** (Merah)

Berkas induk berstatus **"reject"** jika **SALAH SATU** kondisi berikut terpenuhi:

1. ❌ Ada dokumen Pendaftaran yang berstatus **"reject"**, ATAU
2. ❌ Ada dokumen Turnitin yang berstatus **"reject"**, ATAU
3. ❌ Ada dokumen yang masih berstatus **"menunggu"** / **"diproses"**, ATAU
4. ❌ Belum ada dokumen Pendaftaran yang diupload, ATAU
5. ❌ Belum ada dokumen Turnitin yang diupload

**Contoh 1 - Ada dokumen rejected**:
```
Berkas Induk: Rejected ✗
  │
  ├─ Berkas Pendaftaran: Approved ✓
  ├─ Berkas Recognisi: Rejected ✗  ← Ini yang bikin parent reject
  └─ Berkas Turnitin: Approved ✓
```

**Contoh 2 - Ada dokumen menunggu**:
```
Berkas Induk: Rejected ✗
  │
  ├─ Berkas Pendaftaran: Approved ✓
  ├─ Berkas Recognisi: Approved ✓
  └─ Berkas Turnitin: Menunggu ⏳  ← Ini yang bikin parent reject
```

**Contoh 3 - Belum lengkap**:
```
Berkas Induk: Rejected ✗
  │
  ├─ Berkas Pendaftaran: Approved ✓
  └─ Berkas Turnitin: (belum upload)  ← Tidak ada dokumen Turnitin
```

---

## 🔄 Proses Sinkronisasi Otomatis

Status berkas induk **otomatis dihitung dan diupdate** setiap kali:

1. ✅ Mahasiswa upload dokumen baru
2. ✅ SuperAdmin approve/reject dokumen
3. ✅ Mahasiswa hapus dokumen

**Code Logic** (di backend):
```javascript
async _syncBerkasParentStatus(transaction, jenisSidang, idBerkas) {
    // 1. Ambil semua dokumen untuk berkas ini
    const rows = await query(`SELECT * FROM Dokumen WHERE id_berkas = ${idBerkas}`);
    
    // 2. Pisahkan dokumen Pendaftaran dan Turnitin
    const pendaftaranDocs = rows.filter(doc => !doc.jenis_dokumen.includes('turnitin'));
    const turnitinDocs = rows.filter(doc => doc.jenis_dokumen.includes('turnitin'));
    
    // 3. Cek apakah SEMUA dokumen approved
    const bothApproved = 
        pendaftaranDocs.length > 0 &&
        turnitinDocs.length > 0 &&
        pendaftaranDocs.every(doc => doc.status === 'approve') &&
        turnitinDocs.every(doc => doc.status === 'approve');
    
    // 4. Set status berkas induk
    const nextStatus = bothApproved ? 'approve' : 'reject';
    
    // 5. Update database
    await query(`UPDATE Berkas SET status = '${nextStatus}' WHERE id_berkas = ${idBerkas}`);
}
```

---

## 📊 Tabel Database

### Tabel Parent (Berkas Induk)
```sql
-- Sempro
Berkas_Pendaftaran_Sempro
  ├─ id_berkas (PK)
  ├─ nim
  └─ status ← Status berkas induk (approve/reject)

-- Sidang TA
Berkas_Pendaftaran_SidangTA
  ├─ id_berkas (PK)
  ├─ nim
  └─ status ← Status berkas induk (approve/reject)
```

### Tabel Child (Dokumen Individual)
```sql
-- Sempro
Dokumen_Pendaftaran_Sempro
  ├─ id_dokumen (PK)
  ├─ id_berkas (FK) → Link ke parent
  ├─ jenis_dokumen ← "Berkas Pendaftaran", "Turnitin", dll
  ├─ nama_file
  ├─ status ← Status dokumen individual (approve/reject/menunggu)
  └─ tanggal_status_update ← New! Untuk prevent double-click

-- Sidang TA  
Dokumen_Pendaftaran_SidangTA
  ├─ id_dokumen (PK)
  ├─ id_berkas (FK) → Link ke parent
  ├─ jenis_dokumen
  ├─ nama_file
  ├─ status
  └─ tanggal_status_update
```

---

## 🎨 Tampilan di Dashboard

### View SuperAdmin - Dokumen Pendaftaran

**UI Display**:
```
┌────────────────────────────────────────────────────────┐
│ 📄 proposal.pdf                                        │
│    Berkas Pendaftaran                                  │
│                                                        │
│    Berkas Induk: Rejected  ← Status parent (merah)    │
│    Status Dokumen: Approved ← Status anak ini (hijau) │
│                                                        │
│    [ Approve ✓ ] [ Reject ]  ← Buttons (disabled)    │
└────────────────────────────────────────────────────────┘
```

**Interpretasi**:
- **"Berkas Induk: Rejected"** = Status keseluruhan masih ditolak
- **"Status Dokumen: Approved"** = Dokumen INI sudah di-approve
- **Kesimpulan**: Ada dokumen LAIN yang masih bermasalah (rejected/menunggu)

---

## 🔍 Cara Cek Kenapa Berkas Induk "Rejected"

### Langkah 1: Lihat Semua Dokumen Mahasiswa

Di dashboard SuperAdmin:
1. Filter berdasarkan **NIM mahasiswa**
2. Filter **Jenis Sidang** (Sempro atau Sidang TA)
3. Lihat **semua dokumen** untuk mahasiswa tersebut

### Langkah 2: Identifikasi Masalah

Cari dokumen yang statusnya **BUKAN "approve"**:

| Jenis Dokumen | Status | Masalah? |
|---------------|--------|----------|
| Berkas Pendaftaran | ✅ Approved | OK |
| Berkas Recognisi | ❌ Rejected | **INI MASALAHNYA!** |
| Berkas Turnitin | ⏳ Menunggu | **INI JUGA MASALAH!** |

**Kesimpulan**: Berkas induk rejected karena:
- Recognisi masih rejected
- Turnitin masih menunggu review

### Langkah 3: Action Required

**Untuk dokumen "Rejected"**:
- Mahasiswa harus **upload ulang** dokumen yang lebih baik
- Setelah upload ulang, SuperAdmin bisa review lagi

**Untuk dokumen "Menunggu"**:
- SuperAdmin harus **approve atau reject** dokumen tersebut

**Setelah SEMUA approved**:
- Berkas induk otomatis berubah menjadi **"Approved"**

---

## 📝 Contoh Skenario Lengkap

### Skenario 1: Mahasiswa Upload Bertahap

**Step 1 - Upload Berkas Pendaftaran**:
```
Berkas Induk: Rejected ✗
  └─ Berkas Pendaftaran: Menunggu ⏳
  └─ Turnitin: (belum upload)
```
→ Reject karena belum lengkap + masih menunggu

**Step 2 - Admin Approve Pendaftaran**:
```
Berkas Induk: Rejected ✗
  └─ Berkas Pendaftaran: Approved ✓
  └─ Turnitin: (belum upload)
```
→ Reject karena Turnitin belum ada

**Step 3 - Upload Turnitin**:
```
Berkas Induk: Rejected ✗
  └─ Berkas Pendaftaran: Approved ✓
  └─ Turnitin: Menunggu ⏳
```
→ Reject karena Turnitin masih menunggu

**Step 4 - Admin Approve Turnitin**:
```
Berkas Induk: Approved ✓
  └─ Berkas Pendaftaran: Approved ✓
  └─ Turnitin: Approved ✓
```
→ **APPROVE!** Semua lengkap dan approved

---

### Skenario 2: Ada Dokumen Ditolak

**Step 1 - Semua Uploaded, Pending Review**:
```
Berkas Induk: Rejected ✗
  ├─ Berkas Pendaftaran: Menunggu ⏳
  ├─ Berkas Recognisi: Menunggu ⏳
  └─ Turnitin: Menunggu ⏳
```

**Step 2 - Admin Review, Ada yang Reject**:
```
Berkas Induk: Rejected ✗
  ├─ Berkas Pendaftaran: Approved ✓
  ├─ Berkas Recognisi: Rejected ✗  ← Masalah!
  └─ Turnitin: Approved ✓
```
→ Reject karena Recognisi ditolak

**Step 3 - Mahasiswa Upload Ulang Recognisi**:
```
Berkas Induk: Rejected ✗
  ├─ Berkas Pendaftaran: Approved ✓
  ├─ Berkas Recognisi: Menunggu ⏳  ← Upload baru
  └─ Turnitin: Approved ✓
```
→ Reject karena Recognisi baru menunggu review

**Step 4 - Admin Approve Recognisi Baru**:
```
Berkas Induk: Approved ✓
  ├─ Berkas Pendaftaran: Approved ✓
  ├─ Berkas Recognisi: Approved ✓
  └─ Turnitin: Approved ✓
```
→ **APPROVE!** Semua approved

---

## 🔗 Hubungan dengan Status Sidang

Status berkas induk juga **otomatis sinkronisasi** ke tabel `Status_Sidang`:

| Berkas Induk | Status Sidang |
|--------------|---------------|
| **Approved** ✓ | "Sedang Mengikuti Sempro" / "Sedang Mengikuti Sidang Akhir" |
| **Rejected** ✗ | "Belum Mengikuti Sidang" |

**Catatan**: Status final seperti "Lulus Sempro" atau "Tidak Lulus Sempro" tidak akan ditimpa oleh sinkronisasi otomatis.

---

## 🎯 Kesimpulan

### Apa itu "Berkas Induk: Rejected"?

**"Berkas Induk: Rejected"** artinya:
- 📌 Ada minimal **1 dokumen** yang masih **belum approved**
- 📌 Bisa karena dokumen tersebut:
  - ❌ Ditolak (rejected) oleh admin
  - ⏳ Masih menunggu review
  - 🚫 Belum diupload sama sekali

### Bagaimana Cara Mengubah Status?

**Untuk SuperAdmin**:
1. Cari dokumen yang statusnya bukan "approved"
2. Review dan approve/reject
3. Jika reject, beri tahu mahasiswa untuk upload ulang

**Untuk Mahasiswa**:
1. Cek dokumen mana yang di-reject
2. Upload ulang dokumen yang lebih baik
3. Tunggu SuperAdmin review lagi

### Kapan Berkas Induk Jadi "Approved"?

Berkas induk akan **otomatis** berubah menjadi **"Approved"** ketika:
- ✅ Minimal 1 dokumen Pendaftaran uploaded & all approved
- ✅ Minimal 1 dokumen Turnitin uploaded & all approved
- ✅ **SEMUA** dokumen berstatus **"approve"**

---

## 📞 FAQ

**Q: Kenapa satu dokumen sudah approved tapi berkas induk masih rejected?**  
A: Karena ada dokumen LAIN yang belum approved. Cek semua dokumen untuk mahasiswa tersebut.

**Q: Berapa dokumen minimal yang harus diupload?**  
A: Minimal 1 dokumen Pendaftaran + 1 dokumen Turnitin. Exact requirements bisa berbeda per institusi.

**Q: Apakah berkas induk bisa di-approve manual?**  
A: Tidak. Status berkas induk **selalu otomatis** dihitung dari status dokumen anak.

**Q: Bagaimana jika dokumen Turnitin tidak wajib?**  
A: Jika tidak wajib, logic perlu dimodifikasi di backend. Saat ini sistem mengharuskan minimal 1 Turnitin.

---

**Last Updated**: 2024-12-10  
**Author**: Kiro AI  
**Related Docs**: 
- `FEATURE_DOCUMENT_REVIEW_ONCE.md`
- `backend/src/repositories/dokumen.repository.js` (function `_syncBerkasParentStatus`)
