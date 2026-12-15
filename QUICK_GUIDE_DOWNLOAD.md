# ⚡ Quick Guide: Download Template ke Folder Downloads

## 📥 Lokasi File

File **otomatis** tersimpan di:

```
Windows: C:\Users\[NamaAnda]\Downloads\FORM_TA_03_Pendaftaran_Sempro.txt
macOS:   /Users/[NamaAnda]/Downloads/FORM_TA_03_Pendaftaran_Sempro.txt
Linux:   /home/[NamaAnda]/Downloads/FORM_TA_03_Pendaftaran_Sempro.txt
```

---

## 🚀 Cara Menggunakan

### 1. Buka Aplikasi
```
http://localhost:5173
```

### 2. Login sebagai Mahasiswa

### 3. Menu: Upload Berkas → Sempro

### 4. Klik Button Biru "Unduh"

### 5. File Langsung Terdownload! ✅

---

## 🔍 Cara Cek File

### Windows
1. Tekan `Windows + E` (File Explorer)
2. Klik **"Downloads"** di sidebar kiri
3. Cari file **`FORM_TA_03_Pendaftaran_Sempro.txt`**

### Via Search
1. Tekan `Windows + S`
2. Ketik: `FORM_TA_03`
3. File akan muncul

---

## 📊 Console Log

Buka F12 → Console, lihat:

```
📥 Memulai download dari: http://localhost:3000/api/v1/templates/...
📁 Nama file: FORM_TA_03_Pendaftaran_Sempro.txt
✅ File berhasil diambil, ukuran: 1.23 KB
✅ Download selesai! File tersimpan di folder Downloads
📂 Lokasi default: C:\Users\[YourUsername]\Downloads\FORM_TA_03_Pendaftaran_Sempro.txt
```

---

## ⚠️ Troubleshooting

### File tidak muncul?

**Check 1: Browser download history**
- Chrome/Edge: Tekan `Ctrl+J`
- Firefox: Tekan `Ctrl+Shift+Y`

**Check 2: Console error**
- F12 → Console
- Cari error berwarna merah

**Check 3: Backend running?**
```bash
cd backend
npm start
```

---

## ✅ Feature

- ✅ **Otomatis ke Downloads** - Tidak perlu pilih lokasi
- ✅ **One Click** - Langsung download
- ✅ **Loading State** - Button jadi "Mengunduh..."
- ✅ **Notification** - Muncul pesan sukses
- ✅ **Cross-browser** - Chrome, Firefox, Safari, Edge

---

## 📝 Note

Browser akan:
- ✅ Simpan ke folder Downloads default
- ✅ Auto rename jika file sudah ada: `file (1).txt`
- ✅ Tampilkan di download bar (bottom browser)

User **TIDAK** akan diminta pilih lokasi save!

---

**Status:** 🟢 Working!

File otomatis ke `C:\Users\[YourName]\Downloads` tanpa popup! 🎉
