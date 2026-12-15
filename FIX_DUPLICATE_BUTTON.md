# Fix: Duplicate Download Template Button

## 🐛 Masalah

Ada 2 button "Unduh Template":
1. ❌ Button hijau di kanan atas card "Upload Berkas Pendaftaran" (tidak berfungsi)
2. ✅ Button biru di card "Template Pendaftaran Sempro" di sebelah kanan (sudah ada sebelumnya)

## ✅ Solusi

### 1. Hapus Button Hijau dari UploadCard

**Before:**
```jsx
<div className="flex items-center justify-between border-b border-slate-100 pb-4">
  <h2>{title}</h2>
  {jenisSidang === 'Sempro' && jenisDokumen === 'Berkas Pendaftaran' && (
    <button className="bg-emerald-500">
      Unduh Template
    </button>
  )}
</div>
```

**After:**
```jsx
<h2 className="border-b border-slate-100 pb-4">{title}</h2>
```

### 2. Update TemplateCard dengan Fungsi Download yang Sebenarnya

**Before:**
```jsx
function TemplateCard({ name, onDownload }) {
  return (
    <button onClick={onDownload}>Unduh</button>
  );
}

// Di parent:
const handleDownloadTemplate = () => {
  if (onNotify) onNotify('Template berhasil diunduh!'); // ❌ Hanya notifikasi, tidak download
};
```

**After:**
```jsx
function TemplateCard({ name, jenisSidang, onNotify }) {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const templateType = jenisSidang === 'Sempro' ? 'sempro' : 'sidang-ta';
      await downloadTemplate(templateType); // ✅ Download sebenarnya
      if (onNotify) onNotify('Template berhasil diunduh!');
    } catch (err) {
      if (onNotify) onNotify(err?.message || 'Gagal mengunduh template');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <button onClick={handleDownload} disabled={downloading}>
      {downloading ? 'Mengunduh...' : 'Unduh'}
    </button>
  );
}
```

### 3. Tambah Conditional Render - Hanya untuk Sempro

**Before:**
```jsx
<TemplateCard name={info.template} onDownload={handleDownloadTemplate} />
```

**After:**
```jsx
{type === 'sempro' && (
  <TemplateCard 
    name={info.template} 
    jenisSidang={info.jenisSidang}
    onNotify={onNotify}
  />
)}
```

---

## 📸 UI Hasil

### ✅ SEMPRO (Template Card Muncul)

```
┌──────────────────────────┬──────────────────────────┐
│ Upload Berkas            │ Template Pendaftaran     │
│ Pendaftaran              │ Sempro                   │
│                          │                          │
│ [Pilih File]             │ DOCX • 2.4 MB            │
│ [Upload]                 │ [Unduh] ← Button Biru    │
├──────────────────────────┤                          │
│ Upload Berkas            │ Petunjuk:                │
│ Persyaratan / Turnitin   │ - Unduh template         │
│                          │ - Isi data lengkap       │
│ [Pilih File]             │ - Upload dalam PDF       │
│ [Upload]                 │                          │
└──────────────────────────┴──────────────────────────┘
```

### ❌ SEMHAS & SIDANG TA (Template Card TIDAK Muncul)

```
┌──────────────────────────┐
│ Upload Berkas            │
│ Pendaftaran              │
│                          │
│ [Pilih File]             │
│ [Upload]                 │
├──────────────────────────┤
│ Upload Berkas            │
│ Persyaratan / Turnitin   │
│                          │
│ [Pilih File]             │
│ [Upload]                 │
└──────────────────────────┘
```

---

## 🧪 Cara Test

### 1. Restart Frontend

```bash
cd frontend
# Ctrl+C jika sudah running
npm run dev
```

### 2. Test di Browser

1. Login sebagai **Mahasiswa**
2. Menu **"Upload Berkas" → "Sempro"**

**Expected:**
- ✅ Card "Template Pendaftaran Sempro" muncul di sebelah kanan
- ✅ Button biru "Unduh" ada di card tersebut
- ❌ **TIDAK ADA** button hijau "Unduh Template" di card upload

3. Klik button biru **"Unduh"**

**Expected:**
- ✅ File `Form-Pendaftaran-Sempro.txt` terdownload
- ✅ Notifikasi "Template berhasil diunduh!" muncul
- ✅ Button berubah jadi "Mengunduh..." saat proses download

4. Test halaman lain:

**Menu "Upload Berkas" → "Semhas":**
- ❌ Template Card **TIDAK** muncul

**Menu "Upload Berkas" → "Sidang TA":**
- ❌ Template Card **TIDAK** muncul

---

## 📋 Summary Perubahan

| Item | Before | After |
|------|--------|-------|
| Button hijau di UploadCard | ✅ Ada (tidak berfungsi) | ❌ Dihapus |
| Button biru di TemplateCard | ✅ Ada (hanya notifikasi) | ✅ Ada (download sebenarnya) |
| TemplateCard di Semhas | ✅ Muncul | ❌ Tidak muncul |
| TemplateCard di Sidang TA | ✅ Muncul | ❌ Tidak muncul |
| Download functionality | ❌ Tidak bekerja | ✅ Bekerja |

---

## ✅ Checklist Final

- [x] Hapus button hijau dari UploadCard
- [x] Update TemplateCard dengan fungsi download sebenarnya
- [x] Tambah loading state di button (Mengunduh...)
- [x] Conditional render: TemplateCard hanya di Sempro
- [x] Import downloadTemplate dari utils
- [x] Pass jenisSidang dan onNotify ke TemplateCard

---

## 🔍 Debug (Jika Masih Error)

**Buka F12 → Console, klik button "Unduh":**

**Success:**
```
Template URL: http://localhost:3000/api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.txt
Downloading from: ...
Download success: Form-Pendaftaran-Sempro.txt
```

**Error:**
```
Download template error: Gagal mengunduh file (404)
```

---

**Status:** 🟢 Fixed & Simplified

Sekarang hanya ada 1 button "Unduh" (biru) yang berfungsi dengan benar, dan hanya muncul di halaman Sempro!
