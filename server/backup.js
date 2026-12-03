// Full-data backup and restore as JSON.
//
// A backup holds every row of every table, with original ids, so invoice
// numbers, entry-to-invoice links and client links survive a move to another
// server unchanged. Restore REPLACES all existing data in one transaction:
// if anything in the file is invalid, nothing is changed.

const fs = require('fs');
const path = require('path');

const APP = 'timesheet';
const FORMAT_VERSION = 1;

// Insert order respects foreign keys (parents first); deletes run in reverse.
const TABLES = ['clients', 'invoices', 'time_entries'];

function columnsOf(db, table) {
  return db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
}

function exportData(db) {
  const data = {};
  const counts = {};
  for (const table of TABLES) {
    data[table] = db.prepare(`SELECT * FROM ${table} ORDER BY id`).all().map((row) => ({ ...row }));
    counts[table] = data[table].length;
  }
  return {
    app: APP,
    format_version: FORMAT_VERSION,
    exported_at: new Date().toISOString(),
    counts,
    data,
  };
}

// Throws with a readable message if the payload is not a usable backup.
function validateBackup(backup) {
  if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
    throw new Error('Backup must be a JSON object');
  }
  if (backup.app !== APP) {
    throw new Error('This file is not a timesheet backup');
  }
  if (backup.format_version !== FORMAT_VERSION) {
    throw new Error(`Unsupported backup format version: ${backup.format_version}`);
  }
  if (!backup.data || typeof backup.data !== 'object') {
    throw new Error('Backup has no data section');
  }
  for (const table of TABLES) {
    const rows = backup.data[table];
    if (!Array.isArray(rows)) throw new Error(`Backup is missing the "${table}" list`);
    const seen = new Set();
    rows.forEach((row, i) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        throw new Error(`${table} row ${i + 1} is not an object`);
      }
      if (!Number.isInteger(row.id) || row.id < 1) {
        throw new Error(`${table} row ${i + 1} has an invalid id`);
      }
      if (seen.has(row.id)) throw new Error(`${table} has duplicate id ${row.id}`);
      seen.add(row.id);
      for (const [key, value] of Object.entries(row)) {
        const ok = value === null || typeof value === 'string' || typeof value === 'number';
        if (!ok) throw new Error(`${table} id ${row.id}: field "${key}" has an unsupported value`);
      }
    });
  }
}

function restoreData(db, backup) {
  validateBackup(backup);

  const counts = {};
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const table of [...TABLES].reverse()) {
      db.exec(`DELETE FROM ${table}`);
    }
    // Reset AUTOINCREMENT counters so new ids continue from the restored data.
    db.prepare(`DELETE FROM sqlite_sequence WHERE name IN (${TABLES.map(() => '?').join(', ')})`).run(...TABLES);

    for (const table of TABLES) {
      const known = new Set(columnsOf(db, table));
      const rows = backup.data[table];
      for (const row of rows) {
        // Only columns this server's schema has; missing ones take their defaults.
        const cols = Object.keys(row).filter((c) => known.has(c));
        const sql = `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`;
        try {
          db.prepare(sql).run(...cols.map((c) => row[c]));
        } catch (err) {
          throw new Error(`${table} id ${row.id}: ${err.message}`);
        }
      }
      counts[table] = rows.length;
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  return counts;
}

// Write a backup file next to the database, in a "backups" folder. Used as a
// safety copy before every restore, and by the CLI for scheduled backups.
function writeBackupFile(db, dir, prefix = 'timesheet-backup') {
  fs.mkdirSync(dir, { recursive: true });
  const backup = exportData(db);
  const stamp = backup.exported_at.replace(/[:.]/g, '-');
  const file = path.join(dir, `${prefix}-${stamp}.json`);
  fs.writeFileSync(file, JSON.stringify(backup, null, 2));
  return file;
}

module.exports = { exportData, validateBackup, restoreData, writeBackupFile, TABLES };
