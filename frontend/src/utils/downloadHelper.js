/**
 * downloadHelper.js - Helper functions untuk download file
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

/**
 * Download file dari URL ke folder Downloads user
 * Browser akan otomatis menyimpan ke folder Downloads default
 * (biasanya C:\Users\[Username]\Downloads di Windows)
 * 
 * @param {string} url - URL file
 * @param {string} filename - Nama file yang akan didownload
 */
export async function downloadFile(url, filename) {
  try {
    console.log('📥 Memulai download dari:', url);
    console.log('📁 Nama file:', filename);
    
    const response = await fetch(url);
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Download gagal:', response.status, errorText);
      throw new Error(`Gagal mengunduh file (${response.status})`);
    }

    // Get blob dari response
    const blob = await response.blob();
    console.log('✅ File berhasil diambil, ukuran:', (blob.size / 1024).toFixed(2), 'KB');
    console.log('📄 Tipe file:', blob.type);
    
    // Create object URL untuk blob
    const blobUrl = window.URL.createObjectURL(blob);
    
    // Create temporary link element
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename; // Ini yang menentukan nama file di Downloads
    
    // Set attribute untuk memastikan download, bukan open di tab baru
    link.setAttribute('download', filename);
    link.style.display = 'none';
    
    // Append ke body, click, lalu remove
    document.body.appendChild(link);
    link.click();
    
    // Cleanup
    setTimeout(() => {
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
      console.log('✅ Download selesai! File tersimpan di folder Downloads');
      console.log('📂 Lokasi default: C:\\Users\\[YourUsername]\\Downloads\\' + filename);
    }, 100);
    
  } catch (error) {
    console.error('❌ Error downloading file:', error);
    throw error;
  }
}

/**
 * Download template pendaftaran (Microsoft Word .doc)
 * File akan otomatis tersimpan di folder Downloads user
 * 
 * @param {string} templateType - 'sempro' atau 'sidang-ta'
 */
export async function downloadTemplate(templateType) {
  const templates = {
    'sempro': {
      filename: 'FORM-TA-03-Pendaftaran-Sempro.doc',
      displayName: 'FORM-TA-03-Pendaftaran-Sempro.doc',
    },
    'sidang-ta': {
      filename: 'FORM-TA-08-Pendaftaran-Sidang-TA.doc',
      displayName: 'FORM-TA-08-Pendaftaran-Sidang-TA.doc',
    },
  };

  const template = templates[templateType];
  
  if (!template) {
    throw new Error('Template tidak ditemukan');
  }

  const url = `${API_BASE_URL}/templates/${template.filename}`;
  console.log('🔗 Template URL:', url);
  console.log('📄 Format: Microsoft Word Document (.doc)');
  
  await downloadFile(url, template.displayName);
}

/**
 * Get list semua template yang tersedia
 */
export async function getTemplateList() {
  try {
    const response = await fetch(`${API_BASE_URL}/templates`);
    const json = await response.json();
    
    if (json.status === 'success') {
      return json.data;
    }
    
    throw new Error(json.message || 'Gagal mengambil daftar template');
  } catch (error) {
    console.error('Error getting template list:', error);
    throw error;
  }
}
