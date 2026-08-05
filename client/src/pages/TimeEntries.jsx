import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../api';

const today = () => new Date().toISOString().slice(0, 10);

const EMPTY_ENTRY = { client_id: '', project: '', date: today(), hours: '', description: '', rate: '' };

// ---- Paste Import Modal ----
// Accepts tab-separated (Excel/Sheets copy) or CSV rows.
// Expected column order: Date, Client, Project, Description, Hours, Rate (Rate optional)
function PasteModal({ clients, onImported, onClose }) {
  const [text, setText] = useState('');
  const [preview, setPreview] = useState([]);
  const [errors, setErrors] = useState([]);
  const [importing, setImporting] = useState(false);

  const COLS = ['date', 'client', 'project', 'description', 'hours', 'rate'];

  const parseLine = (line) => {
    const sep = line.includes('\t') ? '\t' : ',';
    return line.split(sep).map(c => c.trim().replace(/^"|"$/g, ''));
  };

  const parseDate = (raw) => {
    if (!raw) return null;
    // Try ISO, M/D/YYYY, D/M/YYYY, and common Excel formats
    const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (iso) return `${iso[1]}-${String(iso[2]).padStart(2,'0')}-${String(iso[3]).padStart(2,'0')}`;
    const slash = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (slash) {
      const y = slash[3].length === 2 ? '20' + slash[3] : slash[3];
      return `${y}-${String(slash[1]).padStart(2,'0')}-${String(slash[2]).padStart(2,'0')}`;
    }
    const d = new Date(raw);
    if (!isNaN(d)) return d.toISOString().slice(0, 10);
    return null;
  };

  const resolveClient = (name) => {
    if (!name) return null;
    const match = clients.find(c => c.name.toLowerCase() === name.toLowerCase());
    return match ? match.id : null;
  };

  const parse = (raw) => {
    const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
    const rows = [];
    const errs = [];

    // Skip header row if first column looks like a label not a date
    let start = 0;
    if (lines.length > 0) {
      const firstCells = parseLine(lines[0]);
      const firstIsDate = parseDate(firstCells[0]) !== null;
      if (!firstIsDate) start = 1;
    }

    for (let i = start; i < lines.length; i++) {
      const cells = parseLine(lines[i]);
      if (cells.every(c => !c)) continue;

      const [rawDate, rawClient, project, description, rawHours, rawRate] = cells;
      const date = parseDate(rawDate);
      const hours = parseFloat(rawHours);

      const rowErrs = [];
      if (!date) rowErrs.push('invalid date');
      if (isNaN(hours) || hours <= 0) rowErrs.push('invalid hours');

      if (rowErrs.length) {
        errs.push(`Row ${i + 1}: ${rowErrs.join(', ')} — "${lines[i].slice(0, 60)}"`);
        continue;
      }

      rows.push({
        date,
        client_id: resolveClient(rawClient),
        client_name_raw: rawClient || '',
        project: project || '',
        description: description || '',
        hours,
        rate: rawRate && !isNaN(parseFloat(rawRate)) ? parseFloat(rawRate) : null,
      });
    }

    return { rows, errs };
  };

  const handleTextChange = (e) => {
    const val = e.target.value;
    setText(val);
    if (!val.trim()) { setPreview([]); setErrors([]); return; }
    const { rows, errs } = parse(val);
    setPreview(rows);
    setErrors(errs);
  };

  const handleImport = async () => {
    if (preview.length === 0) return;
    setImporting(true);
    const created = [];
    for (const row of preview) {
      const entry = await api.createEntry({
        date: row.date,
        client_id: row.client_id,
        project: row.project,
        description: row.description,
        hours: row.hours,
        rate: row.rate,
      });
      created.push(entry);
    }
    setImporting(false);
    onImported(created);
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <h2 className="text-lg font-semibold">Paste Time Entries</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          <p className="text-sm text-gray-500">
            Copy rows directly from Excel or Google Sheets and paste below.
            Column order: <code className="bg-gray-100 px-1 rounded text-xs">Date · Client · Project · Description · Hours · Rate (optional)</code>
          </p>
          <p className="text-xs text-gray-400">
            Client names are matched to existing clients (case-insensitive). Dates accept YYYY-MM-DD, M/D/YYYY, or most common formats.
            A header row is auto-detected and skipped.
          </p>

          <textarea
            autoFocus
            className="input font-mono text-xs"
            rows={8}
            placeholder={"2026-06-01\tAcme Corp\tWebsite\tDesign review\t2.5\t150\n2026-06-02\tAcme Corp\tWebsite\tDev work\t4\t"}
            value={text}
            onChange={handleTextChange}
          />

          {errors.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded p-3 space-y-1">
              {errors.map((e, i) => <p key={i} className="text-xs text-red-600">{e}</p>)}
            </div>
          )}

          {preview.length > 0 && (
            <div>
              <p className="text-sm font-medium text-gray-700 mb-2">{preview.length} rows ready to import</p>
              <div className="border rounded overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="px-3 py-1.5 text-left text-gray-500">Date</th>
                      <th className="px-3 py-1.5 text-left text-gray-500">Client</th>
                      <th className="px-3 py-1.5 text-left text-gray-500">Project</th>
                      <th className="px-3 py-1.5 text-left text-gray-500">Description</th>
                      <th className="px-3 py-1.5 text-right text-gray-500">Hours</th>
                      <th className="px-3 py-1.5 text-right text-gray-500">Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((r, i) => (
                      <tr key={i} className="border-b last:border-0">
                        <td className="px-3 py-1">{r.date}</td>
                        <td className="px-3 py-1">
                          {r.client_id
                            ? <span className="text-green-700">{r.client_name_raw}</span>
                            : r.client_name_raw
                              ? <span className="text-yellow-600" title="No matching client found">{r.client_name_raw} ⚠</span>
                              : <span className="text-gray-400">—</span>}
                        </td>
                        <td className="px-3 py-1">{r.project || '—'}</td>
                        <td className="px-3 py-1 max-w-[160px] truncate">{r.description || '—'}</td>
                        <td className="px-3 py-1 text-right">{r.hours}h</td>
                        <td className="px-3 py-1 text-right">{r.rate != null ? `$${r.rate}` : 'default'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t flex justify-between items-center">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn-primary"
            onClick={handleImport}
            disabled={preview.length === 0 || importing}
          >
            {importing ? `Importing…` : `Import ${preview.length} row${preview.length !== 1 ? 's' : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---- Entry Row ----
function EntryRow({ entry, clients, onSave, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ ...entry, rate: entry.rate ?? '' });

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const save = async () => {
    await onSave(entry.id, {
      ...form,
      client_id: form.client_id || null,
      hours: Number(form.hours),
      rate: form.rate !== '' ? Number(form.rate) : null,
    });
    setEditing(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') save();
    if (e.key === 'Escape') { setForm({ ...entry, rate: entry.rate ?? '' }); setEditing(false); }
  };

  if (editing) {
    return (
      <tr className="bg-blue-50">
        <td className="px-2 py-1">
          <input type="date" className="input" value={form.date} onChange={set('date')} onKeyDown={handleKeyDown} />
        </td>
        <td className="px-2 py-1">
          <select className="input" value={form.client_id} onChange={set('client_id')}>
            <option value="">— No client —</option>
            {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </td>
        <td className="px-2 py-1">
          <input className="input" value={form.project || ''} onChange={set('project')} placeholder="Project" onKeyDown={handleKeyDown} />
        </td>
        <td className="px-2 py-1">
          <input className="input" value={form.description || ''} onChange={set('description')} placeholder="Description" onKeyDown={handleKeyDown} />
        </td>
        <td className="px-2 py-1">
          <input className="input text-right" type="number" min="0" step="0.25" value={form.hours} onChange={set('hours')} onKeyDown={handleKeyDown} />
        </td>
        <td className="px-2 py-1">
          <input className="input text-right" type="number" min="0" step="0.01" value={form.rate} onChange={set('rate')} placeholder="Default" onKeyDown={handleKeyDown} />
        </td>
        <td className="px-2 py-1 text-right text-gray-400 text-xs">
          {entry.invoice_id ? <span className="badge-sent">Invoiced</span> : '—'}
        </td>
        <td className="px-2 py-1 flex gap-1">
          <button className="btn-primary" onClick={save}>Save</button>
          <button className="btn-secondary" onClick={() => { setForm({ ...entry, rate: entry.rate ?? '' }); setEditing(false); }}>✕</button>
        </td>
      </tr>
    );
  }

  const effectiveRate = entry.rate ?? entry.default_rate ?? 0;
  return (
    <tr className={`border-b hover:bg-gray-50 ${entry.invoice_id ? 'text-gray-400' : ''}`}>
      <td className="px-3 py-2 text-gray-500 text-sm whitespace-nowrap">{entry.date}</td>
      <td className="px-3 py-2 font-medium">{entry.client_name || '—'}</td>
      <td className="px-3 py-2 text-gray-500 text-sm">{entry.project || '—'}</td>
      <td className="px-3 py-2 text-gray-600 max-w-xs truncate">{entry.description || '—'}</td>
      <td className="px-3 py-2 text-right font-medium">{entry.hours}h</td>
      <td className="px-3 py-2 text-right text-gray-500 text-sm">${Number(effectiveRate).toFixed(2)}</td>
      <td className="px-3 py-2 text-right">
        {entry.invoice_id
          ? <span className="badge-sent">Invoiced</span>
          : <span className="badge-draft">Uninvoiced</span>}
      </td>
      <td className="px-3 py-2 flex gap-1">
        <button className="btn-secondary" onClick={() => setEditing(true)}>Edit</button>
        <button className="btn-danger" onClick={() => onDelete(entry.id)}>✕</button>
      </td>
    </tr>
  );
}

// ---- Add Row ----
function AddRow({ clients, onAdd }) {
  const [form, setForm] = useState(EMPTY_ENTRY);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async () => {
    if (!form.date || !form.hours) { setError('Date and hours are required'); return; }
    try {
      await onAdd({
        ...form,
        client_id: form.client_id || null,
        hours: Number(form.hours),
        rate: form.rate !== '' ? Number(form.rate) : null,
      });
      setForm({ ...EMPTY_ENTRY, date: form.date, client_id: form.client_id });
      setError('');
    } catch (e) { setError(e.message); }
  };

  const handleKeyDown = (e) => { if (e.key === 'Enter') submit(); };

  return (
    <>
      {error && (
        <tr>
          <td colSpan={8} className="px-3 py-1">
            <span className="text-red-600 text-xs">{error}</span>
          </td>
        </tr>
      )}
      <tr className="bg-green-50 border-t-2 border-green-200">
        <td className="px-2 py-1">
          <input type="date" className="input" value={form.date} onChange={set('date')} />
        </td>
        <td className="px-2 py-1">
          <select className="input" value={form.client_id} onChange={set('client_id')}>
            <option value="">— No client —</option>
            {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </td>
        <td className="px-2 py-1">
          <input className="input" value={form.project} onChange={set('project')} placeholder="Project" onKeyDown={handleKeyDown} />
        </td>
        <td className="px-2 py-1">
          <input className="input" value={form.description} onChange={set('description')} placeholder="Description" onKeyDown={handleKeyDown} />
        </td>
        <td className="px-2 py-1">
          <input className="input text-right" type="number" min="0" step="0.25" value={form.hours} onChange={set('hours')} placeholder="0" onKeyDown={handleKeyDown} />
        </td>
        <td className="px-2 py-1">
          <input className="input text-right" type="number" min="0" step="0.01" value={form.rate} onChange={set('rate')} placeholder="Default" onKeyDown={handleKeyDown} />
        </td>
        <td />
        <td className="px-2 py-1">
          <button className="btn-primary" onClick={submit}>Add</button>
        </td>
      </tr>
    </>
  );
}

// ---- Main Page ----
export default function TimeEntries() {
  const [entries, setEntries] = useState([]);
  const [clients, setClients] = useState([]);
  const [filters, setFilters] = useState({ client_id: '', from: '', to: '', invoiced: '' });
  const [showPaste, setShowPaste] = useState(false);

  const load = useCallback(() => {
    api.getEntries(filters).then(setEntries);
  }, [filters]);

  useEffect(() => { api.getClients().then(setClients); }, []);
  useEffect(() => { load(); }, [load]);

  const handleAdd = async (data) => {
    const entry = await api.createEntry(data);
    setEntries(es => [entry, ...es]);
  };

  const handleImported = (newEntries) => {
    setShowPaste(false);
    load();
  };

  const handleSave = async (id, data) => {
    const updated = await api.updateEntry(id, data);
    setEntries(es => es.map(e => e.id === id ? updated : e));
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this entry?')) return;
    await api.deleteEntry(id);
    setEntries(es => es.filter(e => e.id !== id));
  };

  const totalHours = entries.reduce((s, e) => s + e.hours, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Time Entries</h1>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500 mr-2">{totalHours.toFixed(1)}h shown</span>
          <button className="btn-secondary" onClick={() => setShowPaste(true)}>Paste from spreadsheet</button>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-3 flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs text-gray-500 mb-1">Client</label>
          <select className="input w-40" value={filters.client_id} onChange={e => setFilters(f => ({ ...f, client_id: e.target.value }))}>
            <option value="">All clients</option>
            {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">From</label>
          <input type="date" className="input w-36" value={filters.from} onChange={e => setFilters(f => ({ ...f, from: e.target.value }))} />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">To</label>
          <input type="date" className="input w-36" value={filters.to} onChange={e => setFilters(f => ({ ...f, to: e.target.value }))} />
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Status</label>
          <select className="input w-36" value={filters.invoiced} onChange={e => setFilters(f => ({ ...f, invoiced: e.target.value }))}>
            <option value="">All</option>
            <option value="false">Uninvoiced</option>
            <option value="true">Invoiced</option>
          </select>
        </div>
        <button className="btn-secondary" onClick={() => setFilters({ client_id: '', from: '', to: '', invoiced: '' })}>Clear</button>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-3 py-2 text-left text-gray-600">Date</th>
              <th className="px-3 py-2 text-left text-gray-600">Client</th>
              <th className="px-3 py-2 text-left text-gray-600">Project</th>
              <th className="px-3 py-2 text-left text-gray-600">Description</th>
              <th className="px-3 py-2 text-right text-gray-600">Hours</th>
              <th className="px-3 py-2 text-right text-gray-600">Rate</th>
              <th className="px-3 py-2 text-right text-gray-600">Status</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            <AddRow clients={clients} onAdd={handleAdd} />
            {entries.map(e => (
              <EntryRow key={e.id} entry={e} clients={clients} onSave={handleSave} onDelete={handleDelete} />
            ))}
            {entries.length === 0 && (
              <tr><td colSpan={8} className="px-3 py-8 text-center text-gray-400">No entries match your filters</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showPaste && (
        <PasteModal
          clients={clients}
          onImported={handleImported}
          onClose={() => setShowPaste(false)}
        />
      )}
    </div>
  );
}
