const fs = require('fs');
const path = require('path');

function appendToLog(entry) {
  const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const logDir = path.join(__dirname, '..', 'logs');
  const logFile = path.join(logDir, `log-${date}.json`);

  // Buat folder jika belum ada
  if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });

  let logs = [];
  if (fs.existsSync(logFile)) {
    const raw = fs.readFileSync(logFile);
    try {
      logs = JSON.parse(raw);
    } catch (err) {
      console.error('❌ Gagal parse file log:', err);
    }
  }

  logs.push({ timestamp: new Date().toISOString(), ...entry });

  fs.writeFileSync(logFile, JSON.stringify(logs, null, 2));
}
module.exports = { appendToLog };
