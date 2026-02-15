const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./linkvault.db');

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS uploads (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      content TEXT,
      originalName TEXT,
      mimeType TEXT,
      createdAt INTEGER,
      expiresAt INTEGER
    )
  `);
});

module.exports = db;