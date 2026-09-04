import React, { useState, useEffect } from 'react';
import { api } from '../api';

const today = () => new Date().toISOString().slice(0, 10);

function fmt(n) {
  return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function NewInvoiceModal({ clients, onClose, onCreated, defaultClientId = '' }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(() => {
    const client = defaultClientId ? clients.find(c => String(c.id) === String(defaultClientId)) : null;
    return {
      client_ids: defaultClientId ? [String(defaultClientId)] : [],
      from: '',
      to: today(),
      issue_date: today(),
      due_date: '',
      notes: '',
      terms: client ? (client.terms || '') : '',
    };
  });
  const [termsEdited, setTermsEdited] = useState(false);
  const [availableEntries, setAvailableEntries] = useState([]);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const setTerms = (e) => {
    setTermsEdited(true);
    setForm(f => ({ ...f, terms: e.target.value }));
  };

  const toggleClient = (id) => {
    setForm(f => {
      const ids = f.client_ids.includes(id)
        ? f.client_ids.filter(x => x !== id)
        : [...f.client_ids, id];
      let terms = f.terms;
      if (!termsEdited) {
        const soloClient = ids.length === 1 ? clients.find(c => String(c.id) === ids[0]) : null;
        terms = soloClient ? (soloClient.terms || '') : '';
      }
      return { ...f, client_ids: ids, terms };
    });
  };

  const fetchEntries = async (overrideForm) => {
    const f = overrideForm || form;
    const params = {
      from: f.from || undefined,
      to: f.to || undefined,
      invoiced: 'false',
    };
    if (f.client_ids.length === 1) {
      params.client_id = f.client_ids[0];
    } else if (f.client_ids.length > 1) {
      params.client_ids = f.client_ids.join(',');
    }
    const entries = await api.getEntries(params);
    setAvailableEntries(entries);
    setSelectedIds(new Set(entries.map(e => e.id)));
  };

  // If a defaultClientId is provided, jump straight to step 2
  useEffect(() => {
    if (defaultClientId) {
      setLoading(true);
      Promise.all([
        fetchEntries({ ...form, client_ids: [String(defaultClientId)] }),
        api.getNextInvoiceNumber(),
      ]).then(([, { invoice_number }]) => {
        setInvoiceNumber(invoice_number);
        setLoading(false);
        setStep(2);
      });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const nextStep = async () => {
    if (!form.issue_date) { setError('Issue date is required'); return; }
    setError('');
    setLoading(true);
    const [, { invoice_number }] = await Promise.all([fetchEntries(), api.getNextInvoiceNumber()]);
    setInvoiceNumber(invoice_number);
    setLoading(false);
    setStep(2);
  };

  const toggleEntry = (id) => {
    setSelectedIds(s => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  const create = async () => {
    if (!invoiceNumber.trim()) { setError('Invoice number is required'); return; }
    if (selectedIds.size === 0) { setError('Select at least one time entry'); return; }
    setError('');
    setLoading(true);
    try {
      const invoice = await api.createInvoice({
        client_id: form.client_ids.length === 1 ? form.client_ids[0] : null,
        invoice_number: invoiceNumber,
        issue_date: form.issue_date,
        due_date: form.due_date || null,
        notes: form.notes || null,
        terms: form.terms || null,
        entry_ids: [...selectedIds],
      });
      onCreated(invoice);
    } catch (e) { setError(e.message); }
    setLoading(false);
  };

  const selectedEntries = availableEntries.filter(e => selectedIds.has(e.id));
  const subtotal = selectedEntries.reduce((s, e) => s + e.hours * (e.rate ?? e.default_rate ?? 0), 0);

  if (loading && step === 1) {
    return (
      <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl shadow-2xl px-8 py-6 text-gray-500">Loading entries…</div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <h2 className="text-lg font-semibold">New Invoice {step === 2 && '— Select Entries'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {error && <div className="text-red-600 text-sm bg-red-50 px-3 py-2 rounded">{error}</div>}

          {step === 1 && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs text-gray-500 mb-1">
                    Clients
                    {form.client_ids.length === 0
                      ? <span className="text-gray-400 ml-1">(all)</span>
                      : <span className="text-blue-600 ml-1">({form.client_ids.length} selected)</span>
                    }
                  </label>
                  <div className="border rounded p-2 max-h-36 overflow-y-auto space-y-0.5">
                    {clients.map(c => {
                      const checked = form.client_ids.includes(String(c.id));
                      return (
                        <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-gray-50 px-1 py-0.5 rounded">
                          <input type="checkbox" checked={checked} onChange={() => toggleClient(String(c.id))} />
                          {c.name}
                        </label>
                      );
                    })}
                    {clients.length === 0 && <p className="text-gray-400 text-sm px-1">No clients</p>}
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Issue Date *</label>
                  <input type="date" className="input" value={form.issue_date} onChange={set('issue_date')} />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Entries From</label>
                  <input type="date" className="input" value={form.from} onChange={set('from')} />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Entries To</label>
                  <input type="date" className="input" value={form.to} onChange={set('to')} />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Due Date</label>
                  <input type="date" className="input" value={form.due_date} onChange={set('due_date')} />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Terms</label>
                  <input className="input" value={form.terms} onChange={setTerms} placeholder="Net 30" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Notes</label>
                <textarea className="input" rows={3} value={form.notes} onChange={set('notes')} placeholder="Bank details, etc." />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Invoice Number *</label>
                  <input className="input" value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} placeholder="INV-001" autoFocus />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Issue Date</label>
                  <input type="date" className="input" value={form.issue_date} onChange={set('issue_date')} />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Due Date</label>
                  <input type="date" className="input" value={form.due_date} onChange={set('due_date')} />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Terms</label>
                  <input className="input" value={form.terms} onChange={setTerms} placeholder="Net 30" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Notes</label>
                <textarea className="input" rows={2} value={form.notes} onChange={set('notes')} placeholder="Bank details, etc." />
              </div>
              {availableEntries.length === 0 ? (
                <p className="text-gray-400 text-sm py-4">No uninvoiced entries found for these filters.</p>
              ) : (
                <div className="border rounded overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b">
                      <tr>
                        <th className="px-3 py-2 w-8">
                          <input type="checkbox"
                            checked={selectedIds.size === availableEntries.length}
                            onChange={() => {
                              if (selectedIds.size === availableEntries.length) setSelectedIds(new Set());
                              else setSelectedIds(new Set(availableEntries.map(e => e.id)));
                            }}
                          />
                        </th>
                        <th className="px-3 py-2 text-left text-gray-600">Date</th>
                        <th className="px-3 py-2 text-left text-gray-600">Client</th>
                        <th className="px-3 py-2 text-left text-gray-600">Description</th>
                        <th className="px-3 py-2 text-right text-gray-600">Hours</th>
                        <th className="px-3 py-2 text-right text-gray-600">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {availableEntries.map((e, i) => {
                        const rate = e.rate ?? e.default_rate ?? 0;
                        return (
                          <tr key={e.id} className={`border-b hover:bg-blue-50 cursor-pointer ${i % 2 === 0 ? '' : 'bg-gray-50'}`}
                              onClick={() => toggleEntry(e.id)}>
                            <td className="px-3 py-1.5">
                              <input type="checkbox" checked={selectedIds.has(e.id)} onChange={() => {}} />
                            </td>
                            <td className="px-3 py-1.5 text-gray-500">{e.date}</td>
                            <td className="px-3 py-1.5">{e.client_name || '—'}</td>
                            <td className="px-3 py-1.5 max-w-xs truncate text-gray-600">{[e.project, e.description].filter(Boolean).join(' — ') || '—'}</td>
                            <td className="px-3 py-1.5 text-right">{e.hours}h</td>
                            <td className="px-3 py-1.5 text-right font-medium">{fmt(e.hours * rate)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="flex justify-end">
                <span className="text-sm font-semibold">
                  {selectedIds.size} entries selected — Total: {fmt(subtotal)}
                </span>
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t flex justify-between">
          <button className="btn-secondary" onClick={step === 1 ? onClose : () => setStep(1)}>
            {step === 1 ? 'Cancel' : '← Back'}
          </button>
          {step === 1 && (
            <button className="btn-primary" onClick={nextStep} disabled={loading}>
              {loading ? 'Loading…' : 'Next →'}
            </button>
          )}
          {step === 2 && (
            <button className="btn-primary" onClick={create} disabled={loading || selectedIds.size === 0}>
              {loading ? 'Creating…' : 'Create Invoice'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
