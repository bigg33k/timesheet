import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import NewInvoiceModal from '../components/NewInvoiceModal';

function fmt(n) {
  return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [clients, setClients] = useState([]);
  const [invoiceClientId, setInvoiceClientId] = useState(null); // null = closed, '' = all, id = specific client
  const navigate = useNavigate();

  const loadStats = useCallback(() => api.getStats().then(setStats), []);

  useEffect(() => { loadStats(); }, [loadStats]);
  useEffect(() => { api.getClients().then(setClients); }, []);

  const openInvoiceModal = (clientId = '') => setInvoiceClientId(clientId);
  const closeInvoiceModal = () => setInvoiceClientId(null);

  const handleCreated = (invoice) => {
    closeInvoiceModal();
    loadStats();
    navigate('/invoices');
  };

  if (!stats) return <div className="text-gray-400 mt-10 text-center">Loading…</div>;

  const hasUninvoiced = stats.uninvoicedHours > 0;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Dashboard</h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Uninvoiced tile */}
        <div className="card p-5">
          <p className="text-sm text-gray-500">Uninvoiced Hours</p>
          <p className="text-3xl font-bold mt-1 text-blue-600">{Number(stats.uninvoicedHours).toFixed(1)}h</p>
          <p className="text-xs text-gray-400 mt-1">{fmt(stats.uninvoicedAmount)}</p>
          {hasUninvoiced && (
            <button
              className="mt-3 text-xs font-medium text-blue-600 hover:text-blue-800 hover:underline"
              onClick={() => openInvoiceModal('')}
            >
              Create invoice →
            </button>
          )}
        </div>

        <div className="card p-5">
          <p className="text-sm text-gray-500">Outstanding (Sent)</p>
          <p className="text-3xl font-bold mt-1 text-yellow-600">{fmt(stats.outstanding)}</p>
        </div>

        <div className="card p-5">
          <p className="text-sm text-gray-500">Paid (All Time)</p>
          <p className="text-3xl font-bold mt-1 text-green-600">{fmt(stats.paid)}</p>
        </div>
      </div>

      {stats.byClient.length > 0 && (
        <div className="card p-5">
          <h2 className="font-semibold text-gray-700 mb-3">Uninvoiced Hours by Client</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b">
                <th className="pb-2">Client</th>
                <th className="pb-2 text-right">Hours</th>
                <th className="pb-2"></th>
              </tr>
            </thead>
            <tbody>
              {stats.byClient.map(c => (
                <tr key={c.id} className="border-b last:border-0">
                  <td className="py-1.5">{c.name || '(No client)'}</td>
                  <td className="py-1.5 text-right font-medium">{Number(c.hours).toFixed(1)}h</td>
                  <td className="py-1.5 text-right">
                    <button
                      className="text-xs text-blue-600 hover:text-blue-800 hover:underline"
                      onClick={() => openInvoiceModal(c.id ? String(c.id) : '')}
                    >
                      Invoice
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-gray-700">Recent Time Entries</h2>
          <Link to="/time-entries" className="text-sm text-blue-600 hover:underline">View all</Link>
        </div>
        {stats.recent.length === 0 ? (
          <p className="text-sm text-gray-400">No entries yet. <Link to="/time-entries" className="text-blue-600 hover:underline">Add one</Link>.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500 border-b">
                <th className="pb-2">Date</th>
                <th className="pb-2">Client</th>
                <th className="pb-2">Description</th>
                <th className="pb-2 text-right">Hours</th>
              </tr>
            </thead>
            <tbody>
              {stats.recent.map(e => (
                <tr key={e.id} className="border-b last:border-0 hover:bg-gray-50">
                  <td className="py-1.5 text-gray-500">{e.date}</td>
                  <td className="py-1.5">{e.client_name || '—'}</td>
                  <td className="py-1.5 text-gray-600 max-w-xs truncate">{e.description || '—'}</td>
                  <td className="py-1.5 text-right font-medium">{e.hours}h</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {invoiceClientId !== null && (
        <NewInvoiceModal
          clients={clients}
          defaultClientId={invoiceClientId}
          onClose={closeInvoiceModal}
          onCreated={handleCreated}
        />
      )}
    </div>
  );
}
