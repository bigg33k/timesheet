#!/usr/bin/env node
// Command-line backup and restore, for cron jobs and headless servers.
//
//   npm run backup                     write a backup to the backups folder
//   npm run backup -- out.json         write a backup to out.json
//   npm run restore -- in.json         replace ALL data with in.json
//
// Uses the same DB_PATH (and BACKUP_DIR) as the server.

const fs = require('fs');
const path = require('path');
const db = require('../db');
const { exportData, validateBackup, restoreData, writeBackupFile } = require('../backup');

const [command, file] = process.argv.slice(2);

function summary(counts) {
  return Object.entries(counts).map(([t, n]) => `${n} ${t.replace('_', ' ')}`).join(', ');
}

try {
  if (command === 'backup') {
    let out;
    if (file) {
      out = path.resolve(file);
      fs.writeFileSync(out, JSON.stringify(exportData(db), null, 2));
    } else {
      out = writeBackupFile(db, db.backupDir);
    }
    const { counts } = JSON.parse(fs.readFileSync(out, 'utf8'));
    console.log(`Backed up ${summary(counts)} to ${out}`);
  } else if (command === 'restore') {
    if (!file) throw new Error('Give the backup file to restore: npm run restore -- <file.json>');
    let backup;
    try {
      backup = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
    } catch (err) {
      throw new Error(`Could not read ${file}: ${err.message}`);
    }
    validateBackup(backup);
    const safety = writeBackupFile(db, db.backupDir, 'pre-restore');
    console.log(`Saved current data to ${safety}`);
    const counts = restoreData(db, backup);
    console.log(`Restored ${summary(counts)} from ${file}`);
  } else {
    throw new Error('Usage: backup.js backup [file.json] | restore <file.json>');
  }
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}
