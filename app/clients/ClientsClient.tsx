'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import StatusBadge from '@/components/StatusBadge';

interface Client {
  id: number;
  company_name: string;
  contact_name: string;
  contact_email: string | null;
  contact_phone: string | null;
  industry: string | null;
  annual_spend: number;
  current_supplier: string | null;
  contract_end_date: string | null;
  status: string;
  assigned_name: string | null;
  updated_at: string;
}

interface User { id: number; name: string; }

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'lead', label: 'Lead' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'proposal', label: 'Proposal' },
  { value: 'negotiation', label: 'Negotiation' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
  { value: 'renewal_due', label: 'Renewal Due' },
];

function fmt(n: number) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
}

export default function ClientsClient() {
  const [clients, setClients] = useState<Client[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    company_name: '', contact_name: '', contact_email: '',
    contact_phone: '', industry: '', annual_spend: '',
    current_supplier: '', contract_end_date: '', status: 'lead',
    assigned_to: '', notes: '',
  });

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (statusFilter) params.set('status', statusFilter);
    if (assignedFilter) params.set('assignedTo', assignedFilter);
    const res = await fetch(`/api/clients?${params}`);
    const data = await res.json();
    setClients(data.clients ?? []);
    setUsers(data.users ?? []);
    setLoading(false);
  }, [search, statusFilter, assignedFilter]);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await fetch('/api/clients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, annual_spend: parseFloat(form.annual_spend) || 0 }),
    });
    setSaving(false);
    setShowAdd(false);
    setForm({ company_name: '', contact_name: '', contact_email: '', contact_phone: '', industry: '', annual_spend: '', current_supplier: '', contract_end_date: '', status: 'lead', assigned_to: '', notes: '' });
    load();
  };

  const inputStyle: React.CSSProperties = {
    width: '100%', background: 'var(--sidebar)', border: '1px solid var(--border)',
    color: 'var(--text)', borderRadius: '6px', padding: '8px 12px', fontSize: '0.875rem',
  };
  const labelStyle: React.CSSProperties = {
    display: 'block', fontSize: '0.75rem', color: 'var(--muted)', marginBottom: '5px',
    fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em',
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '1.4rem', fontWeight: '700', color: 'var(--text)', margin: 0 }}>🏢 Clients</h1>
          <p style={{ color: 'var(--muted)', margin: '4px 0 0', fontSize: '0.875rem' }}>{clients.length} clients</p>
        </div>
        <button
          onClick={() => setShowAdd(v => !v)}
          style={{
            background: 'var(--primary)', border: 'none', color: '#fff',
            borderRadius: '6px', padding: '9px 18px', fontSize: '0.875rem',
            fontWeight: '600', cursor: 'pointer',
          }}
        >
          + Add Client
        </button>
      </div>

      {/* Add form */}
      {showAdd && (
        <form onSubmit={handleAdd} style={{
          background: 'var(--card)', border: '1px solid var(--border)',
          borderRadius: '10px', padding: '24px', marginBottom: '24px',
        }}>
          <div style={{ fontWeight: '600', color: 'var(--text)', marginBottom: '18px' }}>New Client</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            {[
              ['company_name', 'Company Name *'],
              ['contact_name', 'Contact Name *'],
              ['contact_email', 'Email'],
              ['contact_phone', 'Phone'],
              ['industry', 'Industry'],
              ['annual_spend', 'Annual Spend (£)'],
              ['current_supplier', 'Current Supplier'],
              ['contract_end_date', 'Contract End Date'],
            ].map(([k, label]) => (
              <div key={k}>
                <label style={labelStyle}>{label}</label>
                <input
                  type={k === 'contract_end_date' ? 'date' : k === 'annual_spend' ? 'number' : 'text'}
                  value={(form as Record<string, string>)[k]}
                  onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))}
                  required={k === 'company_name' || k === 'contact_name'}
                  style={inputStyle}
                />
              </div>
            ))}
            <div>
              <label style={labelStyle}>Status</label>
              <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))} style={inputStyle}>
                {STATUS_OPTIONS.filter(o => o.value).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Assign To</label>
              <select value={form.assigned_to} onChange={e => setForm(f => ({ ...f, assigned_to: e.target.value }))} style={inputStyle}>
                <option value="">Unassigned</option>
                {users.map(u => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
              </select>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={labelStyle}>Notes</label>
              <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} style={{ ...inputStyle, resize: 'vertical' }} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: '10px', marginTop: '16px', justifyContent: 'flex-end' }}>
            <button type="button" onClick={() => setShowAdd(false)} style={{ background: 'var(--sidebar)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: '6px', padding: '8px 16px', cursor: 'pointer', fontSize: '0.875rem' }}>Cancel</button>
            <button type="submit" disabled={saving} style={{ background: 'var(--primary)', border: 'none', color: '#fff', borderRadius: '6px', padding: '8px 18px', fontWeight: '600', cursor: 'pointer', fontSize: '0.875rem' }}>
              {saving ? 'Saving…' : 'Add Client'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div style={{
        background: 'var(--card)', border: '1px solid var(--border)',
        borderRadius: '8px', padding: '14px 18px', marginBottom: '16px',
        display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center',
      }}>
        <input
          placeholder="🔍 Search clients…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ ...inputStyle, width: '220px' }}
        />
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ ...inputStyle, width: '160px' }}>
          {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <select value={assignedFilter} onChange={e => setAssignedFilter(e.target.value)} style={{ ...inputStyle, width: '160px' }}>
          <option value="">All Consultants</option>
          {users.map(u => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
        </select>
      </div>

      {/* Table */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--muted)' }}>Loading…</div>
        ) : clients.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--muted)' }}>No clients found.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Company', 'Contact', 'Supplier', 'Annual Spend', 'Status', 'Assigned To', 'Updated'].map(h => (
                  <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: 'var(--muted)', fontWeight: '600', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {clients.map((c, i) => (
                <tr key={c.id} style={{ borderBottom: i < clients.length - 1 ? '1px solid var(--border)' : 'none' }}>
                  <td style={{ padding: '11px 14px' }}>
                    <Link href={`/clients/${c.id}`} style={{ color: 'var(--primary)', fontWeight: '600', textDecoration: 'none' }}>
                      {c.company_name}
                    </Link>
                  </td>
                  <td style={{ padding: '11px 14px', color: 'var(--text)' }}>
                    {c.contact_name}
                    {c.contact_email && <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{c.contact_email}</div>}
                  </td>
                  <td style={{ padding: '11px 14px', color: 'var(--muted)' }}>{c.current_supplier ?? '—'}</td>
                  <td style={{ padding: '11px 14px', color: 'var(--text)', fontWeight: '600' }}>{fmt(c.annual_spend)}</td>
                  <td style={{ padding: '11px 14px' }}><StatusBadge status={c.status} /></td>
                  <td style={{ padding: '11px 14px', color: 'var(--muted)' }}>{c.assigned_name ?? '—'}</td>
                  <td style={{ padding: '11px 14px', color: 'var(--muted)', fontSize: '0.78rem' }}>
                    {new Date(c.updated_at).toLocaleDateString('en-GB')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
