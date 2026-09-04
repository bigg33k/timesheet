const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', (req, res) => {
  const clients = db.prepare('SELECT * FROM clients ORDER BY name').all();
  res.json(clients);
});

router.get('/:id', (req, res) => {
  const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id);
  if (!client) return res.status(404).json({ error: 'Not found' });
  res.json(client);
});

router.post('/', (req, res) => {
  const { name, email, address, default_rate, terms } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const result = db.prepare(
    'INSERT INTO clients (name, email, address, default_rate, terms) VALUES (?, ?, ?, ?, ?)'
  ).run(name, email || null, address || null, default_rate ?? 0, terms || null);
  const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(client);
});

router.put('/:id', (req, res) => {
  const { name, email, address, default_rate, terms } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  db.prepare(
    'UPDATE clients SET name=?, email=?, address=?, default_rate=?, terms=? WHERE id=?'
  ).run(name, email || null, address || null, default_rate ?? 0, terms || null, req.params.id);
  const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id);
  if (!client) return res.status(404).json({ error: 'Not found' });
  res.json(client);
});

router.delete('/:id', (req, res) => {
  const info = db.prepare('DELETE FROM clients WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.status(204).end();
});

module.exports = router;
