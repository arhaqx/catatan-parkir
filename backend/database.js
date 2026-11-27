const sqlite3 = require('sqlite3').verbose();
const path = require('node:path');
const { promisify } = require('node:util');

const dbPath = process.env.DATABASE_PATH || path.resolve(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);
db.configure('busyTimeout', 5000);
const run = promisify(db.run.bind(db));
const all = promisify(db.all.bind(db));

async function initialize() {
    await run(`CREATE TABLE IF NOT EXISTS reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        total_motorcycles INTEGER NOT NULL,
        total_revenue INTEGER NOT NULL,
        notes TEXT,
        photo_path TEXT,
        officer_name TEXT DEFAULT 'Ucup',
        image_hash TEXT,
        photo_status TEXT DEFAULT 'pending',
        duplicate_with_id INTEGER,
        duplicate_date TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    const columns = new Set((await all('PRAGMA table_info(reports)')).map(column => column.name));
    const additions = {
        officer_name: "TEXT DEFAULT 'Ucup'",
        image_hash: 'TEXT',
        photo_status: "TEXT DEFAULT 'pending'",
        duplicate_with_id: 'INTEGER',
        duplicate_date: 'TEXT'
    };
    for (const [name, type] of Object.entries(additions)) {
        if (!columns.has(name)) await run('ALTER TABLE reports ADD COLUMN ' + name + ' ' + type);
    }
}

db.ready = initialize();
module.exports = db;
