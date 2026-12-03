const express = require('express');
const db = require('../db');
const { exportData, validateBackup, restoreData, writeBackupFile } = require('../backup');

const router = express.Router();

// Download everything as one JSON file.
router.get('/', (req, res) => {
  const backup = exportData(db);
  const stamp = backup.exported_at.slice(0, 19).replace(/[:T]/g, '-');
  res.setHeader('Content-Disposition', `attachment; filename="timesheet-backup-${stamp}.json"`);
  res.type('application/json').send(JSON.stringify(backup, null, 2));
});

// Replace all data with the uploaded backup. A safety copy of the current data
// is written to the server's backups folder first.
router.post('/restore', express.json({ limit: '100mb' }), (req, res) => {
  try {
    validateBackup(req.body);
  } catch (err) {
    return res.status(400).json({ error: `Restore failed, no data was changed. ${err.message}` });
  }
  let safetyCopy;
  try {
    safetyCopy = writeBackupFile(db, db.backupDir, 'pre-restore');
  } catch (err) {
    return res.status(500).json({ error: `Could not save a safety copy of the current data, so nothing was restored: ${err.message}` });
  }
  try {
    const counts = restoreData(db, req.body);
    res.json({ restored: counts, safety_copy: safetyCopy });
  } catch (err) {
    res.status(400).json({ error: `Restore failed, no data was changed. ${err.message}` });
  }
});

// Body-parser errors (bad JSON, too large) come here as JSON, not HTML.
router.use((err, req, res, next) => {
  const status = err.status || 500;
  const msg = err.type === 'entity.too.large' ? 'Backup file is too large' :
    err.type === 'entity.parse.failed' ? 'Backup file is not valid JSON' : err.message;
  res.status(status).json({ error: `Restore failed, no data was changed. ${msg}` });
});

module.exports = router;
