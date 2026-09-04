import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../api';
import { downloadInvoicePDF } from '../components/InvoicePDF';
import NewInvoiceModal from '../components/NewInvoiceModal';

function StatusBadge({ status }) {
  return <span className={`badge-${status}`}>{status.charAt(0).toUpperCase() + status.slice(1)}</span>;
}

function fmt(n) {
  return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function invoiceTotal(invoice) {
  return (invoice.entries || []).reduce((s, e) => s + e.hours * (e.rate ?? e.default_rate ?? 0), 0);
}

// ---- Invoice Detail Modal ----
function InvoiceDetailModal({ invoice, onClose, onStatusChange, onDelete }) {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    await downloadInvoicePDF(invoice);
    setDownloading(false);
  };

  const total = invoiceTotal(invoice);

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold">Invoice #{invoice.invoice_number}</h2>
            <StatusBadge status={invoice.status} />
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div><span className="text-gray-500">Client:</span> <span className="font-medium">{invoice.client_name || '—'}</span></div>
            <div><span className="text-gray-500">Issue Date:</span> {invoice.issue_date}</div>
            <div><span className="text-gray-500">Due Date:</span> {invoice.due_date || '—'}</div>
            <div><span className="text-gray-500">Terms:</span> {invoice.terms || '—'}</div>
            {invoice.paid_date && <div><span className="text-gray-500">Paid:</span> {invoice.paid_date}</div>}
          </div>

          {invoice.notes && (
            <div className="bg-gray-50 rounded p-3 text-sm text-gray-600">{invoice.notes}</div>
          )}

          <div className="border rounded overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-3 py-2 text-left text-gray-600">Date</th>
                  <th className="px-3 py-2 text-left text-gray-600">Description</th>
                  <th className="px-3 py-2 text-right text-gray-600">Hours</th>
                  <th className="px-3 py-2 text-right text-gray-600">Rate</th>
                  <th className="px-3 py-2 text-right text-gray-600">Amount</th>
                </tr>
              </thead>
              <tbody>
                {(invoice.entries || []).map(e => {
                  const rate = e.rate ?? e.default_rate ?? 0;
                  return (
                    <tr key={e.id} className="border-b">
                      <td className="px-3 py-1.5 text-gray-500">{e.date}</td>
                      <td className="px-3 py-1.5">{[e.project, e.description].filter(Boolean).join(' — ') || '—'}</td>
                      <td className="px-3 py-1.5 text-right">{e.hours}h</td>
                      <td className="px-3 py-1.5 text-right">{fmt(rate)}/hr</td>
                      <td className="px-3 py-1.5 text-right font-medium">{fmt(e.hours * rate)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-gray-50 border-t">
                <tr>
                  <td colSpan={4} className="px-3 py-2 text-right font-semibold">Total</td>
                  <td className="px-3 py-2 text-right font-bold text-blue-700">{fmt(total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div className="px-6 py-4 border-t flex items-center justify-between flex-wrap gap-2">
          <div className="flex gap-2 flex-wrap">
            {invoice.status === 'draft' && (
              <button className="btn bg-yellow-500 text-white hover:bg-yellow-600"
                onClick={() => onStatusChange(invoice.id, 'sent')}>Mark as Sent</button>
            )}
            {invoice.status === 'sent' && (
              <button className="btn bg-green-600 text-white hover:bg-green-700"
                onClick={() => onStatusChange(invoice.id, 'paid')}>Mark as Paid</button>
            )}
            {invoice.status === 'paid' && (
              <button className="btn-secondary"
                onClick={() => onStatusChange(invoice.id, 'sent')}>Revert to Sent</button>
            )}
            <button className="btn-danger" onClick={() => onDelete(invoice.id)}>Delete</button>
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={onClose}>Close</button>
            <button className="btn-primary" onClick={handleDownload} disabled={downloading}>
              {downloading ? 'Generating…' : 'Download PDF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---- Main Invoices Page ----
export default function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [clients, setClients] = useState([]);
  const [filters, setFilters] = useState({ status: '', client_id: '' });
  const [showNew, setShowNew] = useState(false);
  const [selected, setSelected] = useState(null);

  const load = useCallback(() => {
    api.getInvoices(filters).then(setInvoices);
  }, [filters]);

  useEffect(() => { api.getClients().then(setClients); }, []);
  useEffect(() => { load(); }, [load]);

  const openInvoice = async (id) => {
    const inv = await api.getInvoice(id);
    setSelected(inv);
  };

  const handleCreated = (invoice) => {
    setShowNew(false);
    load();
    setSelected(invoice);
  };

  const handleStatusChange = async (id, status) => {
    const updated = await api.updateInvoiceStatus(id, status);
    setSelected(updated);
    load();
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this invoice? Time entries will be unlinked.')) return;
    await api.deleteInvoice(id);
    setSelected(null);
    load();
  };

  const totalOutstanding = invoices.filter(i => i.status === 'sent').length;
  const totalPaid = invoices.filter(i => i.status === 'paid').length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Invoices</h1>
        <button className="btn-primary" onClick={() => setShowNew(true)}>+ New Invoice</button>
      </div>

      <div className="card p-3 flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs text-gray-500 mb-1">Status</label>
          <select className="input w-36" value={filters.status} onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}>
            <option value="">All</option>
            <option value="draft">Draft</option>
            <option value="sent">Sent</option>
            <option value="paid">Paid</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-500 mb-1">Client</label>
          <select className="input w-40" value={filters.client_id} onChange={e => setFilters(f => ({ ...f, client_id: e.target.value }))}>
            <option value="">All clients</option>
            {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <button className="btn-secondary" onClick={() => setFilters({ status: '', client_id: '' })}>Clear</button>
        <span className="ml-auto text-sm text-gray-500">
          {totalOutstanding > 0 && <span className="text-yellow-600 mr-3">{totalOutstanding} outstanding</span>}
          {totalPaid > 0 && <span className="text-green-600">{totalPaid} paid</span>}
        </span>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-3 py-2 text-left text-gray-600">Invoice #</th>
              <th className="px-3 py-2 text-left text-gray-600">Client</th>
              <th className="px-3 py-2 text-left text-gray-600">Issue Date</th>
              <th className="px-3 py-2 text-left text-gray-600">Due Date</th>
              <th className="px-3 py-2 text-left text-gray-600">Status</th>
              <th className="px-3 py-2 text-right text-gray-600">Total</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map(inv => (
              <tr key={inv.id}
                  className="border-b hover:bg-blue-50 cursor-pointer"
                  onClick={() => openInvoice(inv.id)}>
                <td className="px-3 py-2 font-medium text-blue-700">{inv.invoice_number}</td>
                <td className="px-3 py-2">{inv.client_name || '—'}</td>
                <td className="px-3 py-2 text-gray-500">{inv.issue_date}</td>
                <td className="px-3 py-2 text-gray-500">{inv.due_date || '—'}</td>
                <td className="px-3 py-2"><StatusBadge status={inv.status} /></td>
                <td className="px-3 py-2 text-right font-medium">{fmt(inv.total)}</td>
              </tr>
            ))}
            {invoices.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-8 text-center text-gray-400">No invoices yet</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {showNew && (
        <NewInvoiceModal
          clients={clients}
          onClose={() => setShowNew(false)}
          onCreated={handleCreated}
        />
      )}

      {selected && (
        <InvoiceDetailModal
          invoice={selected}
          onClose={() => setSelected(null)}
          onStatusChange={handleStatusChange}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
