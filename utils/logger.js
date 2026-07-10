const fs = require('fs');
const path = require('path');

function appendToLog(entry) {
  const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const logDir = path.join(__dirname, '..', 'logs');
  const logFile = path.join(logDir, `log-${date}.json`);

  try {
    // Buat folder jika belum ada
    if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });

    let logs = [];
    if (fs.existsSync(logFile)) {
      const raw = fs.readFileSync(logFile);
      try {
        logs = JSON.parse(raw);
        if (!Array.isArray(logs)) throw new Error('isi file log bukan array');
      } catch (err) {
        // Jangan timpa file yang rusak; simpan cadangan agar data tidak hilang.
        const backup = `${logFile}.corrupt-${Date.now()}`;
        console.error(`❌ Gagal parse file log, menyimpan cadangan ke ${backup}:`, err.message);
        try {
          fs.renameSync(logFile, backup);
        } catch (renameErr) {
          console.error('❌ Gagal menyimpan cadangan file log:', renameErr.message);
        }
        logs = [];
      }
    }

    logs.push({ timestamp: new Date().toISOString(), ...entry });

    fs.writeFileSync(logFile, JSON.stringify(logs, null, 2));
  } catch (err) {
    console.error('❌ Gagal menulis file log:', err.message);
  }
}
module.exports = { appendToLog };
