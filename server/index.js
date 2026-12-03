const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
// Mounted before the global JSON parser: restore uploads need a larger body limit.
app.use('/api/backup', require('./routes/backup'));
app.use(express.json());

app.use('/api/clients', require('./routes/clients'));
app.use('/api/time-entries', require('./routes/time-entries'));
app.use('/api/invoices', require('./routes/invoices'));

app.get('/api/stats', (req, res) => {
  const db = require('./db');
  const uninvoicedHours = db.prepare(`
    SELECT COALESCE(SUM(hours), 0) as hours,
           COALESCE(SUM(te.hours * COALESCE(te.rate, c.default_rate, 0)), 0) as amount
    FROM time_entries te
    LEFT JOIN clients c ON te.client_id = c.id
    WHERE te.invoice_id IS NULL
  `).get();
  const outstanding = db.prepare(`
    SELECT COALESCE(SUM(
      (SELECT COALESCE(SUM(te.hours * COALESCE(te.rate, c.default_rate, 0)), 0)
       FROM time_entries te
       LEFT JOIN clients c ON te.client_id = c.id
       WHERE te.invoice_id = i.id)
    ), 0) as total
    FROM invoices i WHERE i.status = 'sent'
  `).get();
  const paid = db.prepare(`
    SELECT COALESCE(SUM(
      (SELECT COALESCE(SUM(te.hours * COALESCE(te.rate, c.default_rate, 0)), 0)
       FROM time_entries te
       LEFT JOIN clients c ON te.client_id = c.id
       WHERE te.invoice_id = i.id)
    ), 0) as total
    FROM invoices i WHERE i.status = 'paid'
  `).get();
  const byClient = db.prepare(`
    SELECT c.id, c.name, COALESCE(SUM(te.hours), 0) as hours
    FROM time_entries te
    LEFT JOIN clients c ON te.client_id = c.id
    WHERE te.invoice_id IS NULL
    GROUP BY te.client_id
    ORDER BY hours DESC
  `).all();
  const recent = db.prepare(`
    SELECT te.*, c.name as client_name
    FROM time_entries te
    LEFT JOIN clients c ON te.client_id = c.id
    ORDER BY te.date DESC, te.id DESC
    LIMIT 10
  `).all();

  res.json({ uninvoicedHours: uninvoicedHours.hours, uninvoicedAmount: uninvoicedHours.amount, outstanding: outstanding.total, paid: paid.total, byClient, recent });
});

const clientDist = path.join(__dirname, '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.listen(PORT, () => console.log(`Timesheet server running on http://localhost:${PORT}`));
