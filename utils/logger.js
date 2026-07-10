const fs = require('fs');
const path = require('path');
const { readJsonSafe, writeJson } = require('./jsonFile');

function appendToLog(entry) {
  const date = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const logDir = path.join(__dirname, '..', 'logs');
  const logFile = path.join(logDir, `log-${date}.json`);

  // Buat folder jika belum ada
  if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });

  const logs = readJsonSafe(logFile, []);
  logs.push({ timestamp: new Date().toISOString(), ...entry });

  writeJson(logFile, logs);
}
module.exports = { appendToLog };
