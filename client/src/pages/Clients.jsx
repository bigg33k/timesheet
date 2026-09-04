import React, { useEffect, useState } from 'react';
import { api } from '../api';

const EMPTY = { name: '', email: '', address: '', default_rate: '', terms: '' };

function ClientRow({ client, onSave, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(client);

  const save = async () => {
    await onSave(client.id, form);
    setEditing(false);
  };

  if (editing) {
    return (
      <tr className="bg-blue-50">
        <td className="px-3 py-2"><input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Client name" /></td>
        <td className="px-3 py-2"><input className="input" value={form.email || ''} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="email@example.com" /></td>
        <td className="px-3 py-2"><input className="input" value={form.address || ''} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder="Address" /></td>
        <td className="px-3 py-2"><input className="input text-right" type="number" min="0" step="0.01" value={form.default_rate ?? ''} onChange={e => setForm(f => ({ ...f, default_rate: e.target.value }))} placeholder="0.00" /></td>
        <td className="px-3 py-2"><input className="input" value={form.terms || ''} onChange={e => setForm(f => ({ ...f, terms: e.target.value }))} placeholder="Net 30" /></td>
        <td className="px-3 py-2 flex gap-2">
          <button className="btn-primary" onClick={save}>Save</button>
          <button className="btn-secondary" onClick={() => { setForm(client); setEditing(false); }}>Cancel</button>
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-b hover:bg-gray-50">
      <td className="px-3 py-2 font-medium">{client.name}</td>
      <td className="px-3 py-2 text-gray-600">{client.email || '—'}</td>
      <td className="px-3 py-2 text-gray-600 text-sm">{client.address || '—'}</td>
      <td className="px-3 py-2 text-right">${Number(client.default_rate).toFixed(2)}/hr</td>
      <td className="px-3 py-2 text-gray-600 text-sm">{client.terms || '—'}</td>
      <td className="px-3 py-2 flex gap-2">
        <button className="btn-secondary" onClick={() => setEditing(true)}>Edit</button>
        <button className="btn-danger" onClick={() => onDelete(client.id)}>Delete</button>
      </td>
    </tr>
  );
}

export default function Clients() {
  const [clients, setClients] = useState([]);
  const [newClient, setNewClient] = useState(EMPTY);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { api.getClients().then(setClients); }, []);

  const handleAdd = async () => {
    if (!newClient.name.trim()) { setError('Name is required'); return; }
    try {
      const c = await api.createClient({ ...newClient, default_rate: Number(newClient.default_rate) || 0 });
      setClients(cs => [...cs, c]);
      setNewClient(EMPTY);
      setAdding(false);
      setError('');
    } catch (e) { setError(e.message); }
  };

  const handleSave = async (id, data) => {
    const updated = await api.updateClient(id, { ...data, default_rate: Number(data.default_rate) || 0 });
    setClients(cs => cs.map(c => c.id === id ? updated : c));
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this client? Their time entries will be unlinked.')) return;
    await api.deleteClient(id);
    setClients(cs => cs.filter(c => c.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Clients</h1>
        <button className="btn-primary" onClick={() => setAdding(true)}>+ New Client</button>
      </div>

      {error && <div className="text-red-600 text-sm bg-red-50 px-3 py-2 rounded">{error}</div>}

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-3 py-2 text-left text-gray-600">Name</th>
              <th className="px-3 py-2 text-left text-gray-600">Email</th>
              <th className="px-3 py-2 text-left text-gray-600">Address</th>
              <th className="px-3 py-2 text-right text-gray-600">Rate</th>
              <th className="px-3 py-2 text-left text-gray-600">Terms</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {adding && (
              <tr className="bg-blue-50 border-b">
                <td className="px-3 py-2"><input className="input" autoFocus value={newClient.name} onChange={e => setNewClient(f => ({ ...f, name: e.target.value }))} placeholder="Client name" /></td>
                <td className="px-3 py-2"><input className="input" value={newClient.email} onChange={e => setNewClient(f => ({ ...f, email: e.target.value }))} placeholder="email@example.com" /></td>
                <td className="px-3 py-2"><input className="input" value={newClient.address} onChange={e => setNewClient(f => ({ ...f, address: e.target.value }))} placeholder="Address" /></td>
                <td className="px-3 py-2"><input className="input text-right" type="number" min="0" step="0.01" value={newClient.default_rate} onChange={e => setNewClient(f => ({ ...f, default_rate: e.target.value }))} placeholder="0.00" /></td>
                <td className="px-3 py-2"><input className="input" value={newClient.terms} onChange={e => setNewClient(f => ({ ...f, terms: e.target.value }))} placeholder="Net 30" /></td>
                <td className="px-3 py-2 flex gap-2">
                  <button className="btn-primary" onClick={handleAdd}>Add</button>
                  <button className="btn-secondary" onClick={() => { setAdding(false); setError(''); }}>Cancel</button>
                </td>
              </tr>
            )}
            {clients.map(c => (
              <ClientRow key={c.id} client={c} onSave={handleSave} onDelete={handleDelete} />
            ))}
            {!adding && clients.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-6 text-center text-gray-400">No clients yet</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
