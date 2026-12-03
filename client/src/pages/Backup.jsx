import React, { useState } from 'react';
import { api } from '../api';

const LABELS = { clients: 'Clients', invoices: 'Invoices', time_entries: 'Time entries' };

function Counts({ counts }) {
  return (
    <ul className="text-sm text-gray-700 space-y-0.5">
      {Object.keys(LABELS).map(t => (
        <li key={t}>{LABELS[t]}: <span className="font-medium">{counts?.[t] ?? 0}</span></li>
      ))}
    </ul>
  );
}

export default function Backup() {
  const [file, setFile] = useState(null);      // { name, backup }
  const [readError, setReadError] = useState('');
  const [restoring, setRestoring] = useState(false);
  const [result, setResult] = useState(null);  // { restored, safety_copy }
  const [error, setError] = useState('');

  const handleFile = async (e) => {
    setFile(null); setReadError(''); setResult(null); setError('');
    const f = e.target.files[0];
    if (!f) return;
    try {
      const backup = JSON.parse(await f.text());
      if (backup?.app !== 'timesheet' || !backup.data) throw new Error('This file is not a timesheet backup.');
      setFile({ name: f.name, backup });
    } catch (err) {
      setReadError(err instanceof SyntaxError ? 'This file is not valid JSON.' : err.message);
    }
    e.target.value = '';
  };

  const handleRestore = async () => {
    if (!window.confirm('Replace ALL clients, time entries and invoices on this server with the contents of this backup?')) return;
    setRestoring(true); setError('');
    try {
      setResult(await api.restoreBackup(file.backup));
      setFile(null);
    } catch (err) {
      setError(err.message);
    }
    setRestoring(false);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-gray-800">Backup &amp; Restore</h1>

      <div className="card p-5 space-y-3">
        <h2 className="font-semibold text-gray-700">Download a backup</h2>
        <p className="text-sm text-gray-600">
          One JSON file with every client, time entry and invoice, including their links to each other.
          Use it to keep a copy, or to move everything to another server.
        </p>
        <a className="btn-primary inline-block" href="/api/backup" download>Download backup</a>
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="font-semibold text-gray-700">Restore from a backup</h2>
        <p className="text-sm text-gray-600">
          Restoring <span className="font-semibold text-red-600">replaces all data</span> on this server with the backup.
          A copy of the current data is saved on the server first.
        </p>
        <input type="file" accept="application/json,.json" onChange={handleFile} className="text-sm" />
        {readError && <p className="text-sm text-red-600">{readError}</p>}

        {file && (
          <div className="rounded border border-gray-200 bg-gray-50 p-3 space-y-2">
            <p className="text-sm text-gray-700">
              <span className="font-medium">{file.name}</span>
              {file.backup.exported_at && <> — made {new Date(file.backup.exported_at).toLocaleString()}</>}
            </p>
            <Counts counts={Object.fromEntries(Object.keys(LABELS).map(t => [t, file.backup.data[t]?.length]))} />
            <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={handleRestore} disabled={restoring}>
              {restoring ? 'Restoring…' : 'Replace all data with this backup'}
            </button>
          </div>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}
        {result && (
          <div className="rounded border border-green-200 bg-green-50 p-3 space-y-2">
            <p className="text-sm font-medium text-green-700">Restore complete.</p>
            <Counts counts={result.restored} />
            <p className="text-xs text-gray-500">Previous data saved on the server at {result.safety_copy}</p>
          </div>
        )}
      </div>
    </div>
  );
}
