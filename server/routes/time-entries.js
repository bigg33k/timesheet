const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', (req, res) => {
  const { client_id, client_ids, from, to, invoiced } = req.query;
  let sql = `
    SELECT te.*, c.name as client_name, c.default_rate
    FROM time_entries te
    LEFT JOIN clients c ON te.client_id = c.id
    WHERE 1=1
  `;
  const params = [];

  if (client_ids) {
    const ids = String(client_ids).split(',').map(s => s.trim()).filter(Boolean);
    if (ids.length === 1) {
      sql += ' AND te.client_id = ?'; params.push(ids[0]);
    } else if (ids.length > 1) {
      sql += ` AND te.client_id IN (${ids.map(() => '?').join(',')})`;
      params.push(...ids);
    }
  } else if (client_id) { sql += ' AND te.client_id = ?'; params.push(client_id); }
  if (from)      { sql += ' AND te.date >= ?';      params.push(from); }
  if (to)        { sql += ' AND te.date <= ?';      params.push(to); }
  if (invoiced === 'true')  { sql += ' AND te.invoice_id IS NOT NULL'; }
  if (invoiced === 'false') { sql += ' AND te.invoice_id IS NULL'; }

  sql += ' ORDER BY te.date DESC, te.id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.get('/:id', (req, res) => {
  const entry = db.prepare(`
    SELECT te.*, c.name as client_name, c.default_rate
    FROM time_entries te LEFT JOIN clients c ON te.client_id = c.id
    WHERE te.id = ?
  `).get(req.params.id);
  if (!entry) return res.status(404).json({ error: 'Not found' });
  res.json(entry);
});

router.post('/', (req, res) => {
  const { client_id, project, date, hours, description, rate } = req.body;
  if (!date || hours == null) return res.status(400).json({ error: 'date and hours are required' });
  const result = db.prepare(
    'INSERT INTO time_entries (client_id, project, date, hours, description, rate) VALUES (?,?,?,?,?,?)'
  ).run(client_id || null, project || null, date, hours, description || null, rate ?? null);
  const entry = db.prepare(`
    SELECT te.*, c.name as client_name, c.default_rate
    FROM time_entries te LEFT JOIN clients c ON te.client_id = c.id
    WHERE te.id = ?
  `).get(result.lastInsertRowid);
  res.status(201).json(entry);
});

router.put('/:id', (req, res) => {
  const { client_id, project, date, hours, description, rate } = req.body;
  if (!date || hours == null) return res.status(400).json({ error: 'date and hours are required' });
  const info = db.prepare(
    'UPDATE time_entries SET client_id=?, project=?, date=?, hours=?, description=?, rate=? WHERE id=?'
  ).run(client_id || null, project || null, date, hours, description || null, rate ?? null, req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Not found' });
  const entry = db.prepare(`
    SELECT te.*, c.name as client_name, c.default_rate
    FROM time_entries te LEFT JOIN clients c ON te.client_id = c.id
    WHERE te.id = ?
  `).get(req.params.id);
  res.json(entry);
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM time_entries WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.status(204).end();
});

module.exports = router;
