/**
 * create-doc-templates.js
 * Script untuk membuat file .doc template dari konten
 * 
 * Note: File ini membuat .rtf yang kompatibel dengan Microsoft Word
 * RTF (Rich Text Format) dapat dibuka dan diedit di Word
 * 
 * Usage: node create-doc-templates.js
 */

const fs = require('fs');
const path = require('path');

// Fungsi untuk membuat RTF content
function createRTF(content) {
  // RTF header dengan font Times New Roman, size 12
  const header = `{\\rtf1\\ansi\\deff0 {\\fonttbl {\\f0 Times New Roman;}}\\f0\\fs24\n`;
  
  // Convert line breaks dan special characters
  let rtfContent = content
    .split('\n')
    .map(line => {
      // Escape special RTF characters
      line = line.replace(/\\/g, '\\\\');
      line = line.replace(/{/g, '\\{');
      line = line.replace(/}/g, '\\}');
      
      // Convert underscores to actual underlines
      line = line.replace(/_+/g, (match) => {
        return '\\ul ' + '\\_'.repeat(match.length) + '\\ul0 ';
      });
      
      // Add paragraph break
      return line + '\\par\n';
    })
    .join('');
  
  const footer = '}';
  
  return header + rtfContent + footer;
}

// Template Sempro
const semproContent = `FORM TA-03


FORM PENDAFTARAN SEMINAR PROPOSAL TUGAS AKHIR



Saya yang bertanda tangan di bawah ini:


Nama Mahasiswa      : _____________________________________________


NIM                 : _____________________________________________

Program Studi       : _____________________________________________

Semester            : _____ Tahun Ajaran : 20____/20____


Judul Proposal      : _____________________________________________
                      _____________________________________________
                      _____________________________________________


Kandidat Dosen Pembimbing (jika ada):
                      _____________________________________________

NIP                 : _____________________________________________



Mendaftar untuk Seminar Proposal Tugas Akhir.




Surakarta, _____________ 20...






                                                    Pendaftar,






                                                    ________________________

                                                    NIM: __________________
`;

// Template Sidang TA
const sidangTAContent = `FORM TA-04


FORM PENDAFTARAN SIDANG AKHIR TUGAS AKHIR



Saya yang bertanda tangan di bawah ini:


Nama Mahasiswa      : _____________________________________________


NIM                 : _____________________________________________

Program Studi       : _____________________________________________

Semester            : _____ Tahun Ajaran : 20____/20____


Judul Tugas Akhir   : _____________________________________________
                      _____________________________________________
                      _____________________________________________


Dosen Pembimbing 1  : _____________________________________________

NIP                 : _____________________________________________


Dosen Pembimbing 2  : _____________________________________________

NIP                 : _____________________________________________



Mendaftar untuk Sidang Akhir Tugas Akhir.




Surakarta, _____________ 20...






                                                    Pendaftar,






                                                    ________________________

                                                    NIM: __________________
`;

// Directory untuk templates
const templatesDir = path.join(__dirname, 'public', 'templates');

// Pastikan directory exists
if (!fs.existsSync(templatesDir)) {
  fs.mkdirSync(templatesDir, { recursive: true });
  console.log('✓ Created templates directory');
}

// Create RTF files
try {
  // Sempro
  const semproRTF = createRTF(semproContent);
  fs.writeFileSync(
    path.join(templatesDir, 'FORM-TA-03-Pendaftaran-Sempro.doc'),
    semproRTF,
    'utf8'
  );
  console.log('✓ Created FORM-TA-03-Pendaftaran-Sempro.doc');
  
  // Sidang TA
  const sidangTARTF = createRTF(sidangTAContent);
  fs.writeFileSync(
    path.join(templatesDir, 'FORM-TA-04-Pendaftaran-Sidang-TA.doc'),
    sidangTARTF,
    'utf8'
  );
  console.log('✓ Created FORM-TA-04-Pendaftaran-Sidang-TA.doc');
  
  console.log('\n✅ Template files created successfully!');
  console.log('📂 Location: backend/public/templates/');
  console.log('\nNote: Files are in RTF format with .doc extension');
  console.log('      They can be opened and edited in Microsoft Word');
  
} catch (error) {
  console.error('❌ Error creating template files:', error);
  process.exit(1);
}
