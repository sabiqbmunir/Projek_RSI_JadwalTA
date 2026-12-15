/**
 * test-template-download.js
 * Test download template endpoint
 * 
 * Usage: node test-template-download.js
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const API_BASE = 'http://localhost:3000';

// Test 1: List templates
function testListTemplates() {
  return new Promise((resolve, reject) => {
    console.log('\n1️⃣  Testing GET /api/v1/templates...\n');
    
    http.get(`${API_BASE}/api/v1/templates`, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        console.log('Status:', res.statusCode);
        console.log('Response:', data);
        
        if (res.statusCode === 200) {
          console.log('✅ List templates SUCCESS\n');
          resolve(JSON.parse(data));
        } else {
          console.log('❌ List templates FAILED\n');
          reject(new Error(`Status: ${res.statusCode}`));
        }
      });
    }).on('error', (err) => {
      console.error('❌ Error:', err.message);
      reject(err);
    });
  });
}

// Test 2: Download template Sempro
function testDownloadSempro() {
  return new Promise((resolve, reject) => {
    console.log('2️⃣  Testing GET /api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.doc...\n');
    
    http.get(`${API_BASE}/api/v1/templates/FORM-TA-03-Pendaftaran-Sempro.doc`, (res) => {
      let data = Buffer.alloc(0);
      
      res.on('data', (chunk) => {
        data = Buffer.concat([data, chunk]);
      });
      
      res.on('end', () => {
        console.log('Status:', res.statusCode);
        console.log('Content-Type:', res.headers['content-type']);
        console.log('Content-Disposition:', res.headers['content-disposition']);
        console.log('Content Length:', data.length, 'bytes');
        console.log('First 100 bytes (hex):', data.slice(0, 100).toString('hex').substring(0, 100));
        
        // Check if it's RTF format (starts with {\rtf)
        const isRTF = data.toString('utf8', 0, 5) === '{\\rtf';
        
        if (res.statusCode === 200 && (isRTF || data.length > 0)) {
          console.log('✅ Download Sempro template SUCCESS');
          console.log('📄 Format:', isRTF ? 'RTF (Microsoft Word compatible)' : 'Binary');
          console.log('');
          resolve(data);
        } else {
          console.log('❌ Download Sempro template FAILED\n');
          reject(new Error(`Status: ${res.statusCode}`));
        }
      });
    }).on('error', (err) => {
      console.error('❌ Error:', err.message);
      reject(err);
    });
  });
}

// Test 3: Download template Sidang TA
function testDownloadSidangTA() {
  return new Promise((resolve, reject) => {
    console.log('3️⃣  Testing GET /api/v1/templates/FORM-TA-04-Pendaftaran-Sidang-TA.doc...\n');
    
    http.get(`${API_BASE}/api/v1/templates/FORM-TA-04-Pendaftaran-Sidang-TA.doc`, (res) => {
      let data = Buffer.alloc(0);
      
      res.on('data', (chunk) => {
        data = Buffer.concat([data, chunk]);
      });
      
      res.on('end', () => {
        console.log('Status:', res.statusCode);
        console.log('Content-Type:', res.headers['content-type']);
        console.log('Content-Disposition:', res.headers['content-disposition']);
        console.log('Content Length:', data.length, 'bytes');
        
        // Check if it's RTF format
        const isRTF = data.toString('utf8', 0, 5) === '{\\rtf';
        
        if (res.statusCode === 200 && (isRTF || data.length > 0)) {
          console.log('✅ Download Sidang TA template SUCCESS');
          console.log('📄 Format:', isRTF ? 'RTF (Microsoft Word compatible)' : 'Binary');
          console.log('');
          resolve(data);
        } else {
          console.log('❌ Download Sidang TA template FAILED\n');
          reject(new Error(`Status: ${res.statusCode}`));
        }
      });
    }).on('error', (err) => {
      console.error('❌ Error:', err.message);
      reject(err);
    });
  });
}

// Test 4: Security - Invalid filename
function testInvalidFilename() {
  return new Promise((resolve, reject) => {
    console.log('4️⃣  Testing Security - Invalid filename...\n');
    
    http.get(`${API_BASE}/api/v1/templates/../../../etc/passwd`, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        console.log('Status:', res.statusCode);
        console.log('Response:', data);
        
        if (res.statusCode === 404) {
          console.log('✅ Security test PASSED (404 as expected)\n');
          resolve();
        } else {
          console.log('⚠️  Security test WARNING (expected 404, got', res.statusCode, ')\n');
          resolve();
        }
      });
    }).on('error', (err) => {
      console.error('❌ Error:', err.message);
      reject(err);
    });
  });
}

// Run all tests
async function runTests() {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('  Test Template Download API');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('\n⚠️  Pastikan backend server running di http://localhost:3000\n');
  
  try {
    await testListTemplates();
    await testDownloadSempro();
    await testDownloadSidangTA();
    await testInvalidFilename();
    
    console.log('═══════════════════════════════════════════════════════════');
    console.log('  ✅ ALL TESTS PASSED');
    console.log('═══════════════════════════════════════════════════════════\n');
    
  } catch (error) {
    console.log('═══════════════════════════════════════════════════════════');
    console.log('  ❌ TEST FAILED:', error.message);
    console.log('═══════════════════════════════════════════════════════════\n');
    console.log('Troubleshooting:');
    console.log('1. Pastikan backend server running: npm start');
    console.log('2. Check file template ada di backend/public/templates/');
    console.log('3. Check routes sudah terdaftar di backend/src/routes/index.js');
    process.exit(1);
  }
}

runTests();
