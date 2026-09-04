const express = require('express');
const router = express.Router();
const db = require('../db');

const withEntries = (invoice) => {
  if (!invoice) return null;
  const entries = db.prepare(`
    SELECT te.*, c.name as client_name, c.default_rate
    FROM time_entries te LEFT JOIN clients c ON te.client_id = c.id
    WHERE te.invoice_id = ?
    ORDER BY te.date
  `).all(invoice.id);
  return { ...invoice, entries };
};

router.get('/', (req, res) => {
  const { status, client_id } = req.query;
  let sql = `
    SELECT i.*, c.name as client_name,
      COALESCE((
        SELECT SUM(te.hours * COALESCE(te.rate, c2.default_rate, 0))
        FROM time_entries te
        LEFT JOIN clients c2 ON te.client_id = c2.id
        WHERE te.invoice_id = i.id
      ), 0) as total
    FROM invoices i LEFT JOIN clients c ON i.client_id = c.id
    WHERE 1=1
  `;
  const params = [];
  if (status)    { sql += ' AND i.status = ?';    params.push(status); }
  if (client_id) { sql += ' AND i.client_id = ?'; params.push(client_id); }
  sql += ' ORDER BY i.issue_date DESC, i.id DESC';
  res.json(db.prepare(sql).all(...params));
});

router.get('/next-number', (req, res) => {
  const rows = db.prepare('SELECT invoice_number FROM invoices').all();
  let max = 0;
  for (const { invoice_number } of rows) {
    const m = invoice_number && invoice_number.match(/(\d+)$/);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  const next = max + 1;
  const num = String(next).padStart(Math.max(3, String(next).length), '0');
  res.json({ invoice_number: `INV-${num}` });
});

router.get('/:id', (req, res) => {
  const invoice = db.prepare(`
    SELECT i.*, c.name as client_name, c.email as client_email, c.address as client_address
    FROM invoices i LEFT JOIN clients c ON i.client_id = c.id
    WHERE i.id = ?
  `).get(req.params.id);
  if (!invoice) return res.status(404).json({ error: 'Not found' });
  res.json(withEntries(invoice));
});

router.post('/', (req, res) => {
  const { client_id, invoice_number, issue_date, due_date, notes, terms, entry_ids } = req.body;
  if (!invoice_number || !issue_date) {
    return res.status(400).json({ error: 'invoice_number and issue_date are required' });
  }

  let resolvedTerms = terms || null;
  if (!resolvedTerms && client_id) {
    const client = db.prepare('SELECT terms FROM clients WHERE id = ?').get(client_id);
    resolvedTerms = (client && client.terms) || null;
  }

  let id;
  try {
    db.exec('BEGIN');
    const result = db.prepare(
      'INSERT INTO invoices (client_id, invoice_number, issue_date, due_date, notes, terms) VALUES (?,?,?,?,?,?)'
    ).run(client_id || null, invoice_number, issue_date, due_date || null, notes || null, resolvedTerms);
    id = result.lastInsertRowid;

    if (entry_ids && entry_ids.length > 0) {
      const update = db.prepare('UPDATE time_entries SET invoice_id = ? WHERE id = ?');
      for (const eid of entry_ids) update.run(id, eid);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    return res.status(400).json({ error: e.message });
  }

  const invoice = db.prepare(`
    SELECT i.*, c.name as client_name, c.email as client_email, c.address as client_address
    FROM invoices i LEFT JOIN clients c ON i.client_id = c.id
    WHERE i.id = ?
  `).get(id);
  res.status(201).json(withEntries(invoice));
});

router.put('/:id', (req, res) => {
  const { invoice_number, issue_date, due_date, notes, terms, entry_ids } = req.body;
  if (!invoice_number || !issue_date) {
    return res.status(400).json({ error: 'invoice_number and issue_date are required' });
  }

  try {
    db.exec('BEGIN');
    const info = db.prepare(
      'UPDATE invoices SET invoice_number=?, issue_date=?, due_date=?, notes=?, terms=? WHERE id=?'
    ).run(invoice_number, issue_date, due_date || null, notes || null, terms || null, req.params.id);
    if (info.changes === 0) { db.exec('ROLLBACK'); return res.status(404).json({ error: 'Not found' }); }

    db.prepare('UPDATE time_entries SET invoice_id = NULL WHERE invoice_id = ?').run(req.params.id);
    if (entry_ids && entry_ids.length > 0) {
      const stmt = db.prepare('UPDATE time_entries SET invoice_id = ? WHERE id = ?');
      for (const eid of entry_ids) stmt.run(req.params.id, eid);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    return res.status(400).json({ error: e.message });
  }

  const invoice = db.prepare(`
    SELECT i.*, c.name as client_name, c.email as client_email, c.address as client_address
    FROM invoices i LEFT JOIN clients c ON i.client_id = c.id
    WHERE i.id = ?
  `).get(req.params.id);
  res.json(withEntries(invoice));
});

router.patch('/:id/status', (req, res) => {
  const { status, paid_date } = req.body;
  const valid = ['draft', 'sent', 'paid'];
  if (!valid.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const info = db.prepare(
    'UPDATE invoices SET status=?, paid_date=? WHERE id=?'
  ).run(status, status === 'paid' ? (paid_date || new Date().toISOString().slice(0,10)) : null, req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Not found' });
  const invoice = db.prepare(`
    SELECT i.*, c.name as client_name, c.email as client_email, c.address as client_address
    FROM invoices i LEFT JOIN clients c ON i.client_id = c.id
    WHERE i.id = ?
  `).get(req.params.id);
  res.json(withEntries(invoice));
});

router.delete('/:id', (req, res) => {
  db.prepare('UPDATE time_entries SET invoice_id = NULL WHERE invoice_id = ?').run(req.params.id);
  const info = db.prepare('DELETE FROM invoices WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.status(204).end();
});

module.exports = router;
