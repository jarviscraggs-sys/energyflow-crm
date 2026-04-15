'use client';

import { useEffect, useState } from 'react';

interface TeamMember {
  id: number; name: string; email: string; role: string; commission_rate: number;
  is_active: number; created_at: string; client_count: number; pipeline_value: number; total_commission: number;
}

function AddMemberModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'consultant', commission_rate: '5' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const f = (k: string, v: string) => setForm(prev => ({ ...prev, [k]: v }));

  const save = async () => {
    if (!form.name || !form.email || !form.password) return;
    setSaving(true);
    const res = await fetch('/api/team', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, commission_rate: parseFloat(form.commission_rate) || 5 }),
    });
    const data = await res.json();
    if (!res.ok) { setError(data.error || 'Failed'); setSaving(false); return; }
    onSaved(); onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: '420px' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Add Team Member</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', fontSize: '1.2rem' }}>✕</button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {[
            { label: 'Full Name *', key: 'name' },
            { label: 'Email *', key: 'email', type: 'email' },
            { label: 'Password *', key: 'password', type: 'password' },
          ].map(({ label, key, type }) => (
            <div key={key}>
              <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--muted)', marginBottom: '4px' }}>{label}</label>
              <input type={type || 'text'} value={form[key as keyof typeof form]} onChange={e => f(key, e.target.value)} />
            </div>
          ))}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--muted)', marginBottom: '4px' }}>Role</label>
              <select value={form.role} onChange={e => f('role', e.target.value)}>
                {['admin', 'manager', 'consultant'].map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--muted)', marginBottom: '4px' }}>Commission Rate (%)</label>
              <input type="number" value={form.commission_rate} onChange={e => f('commission_rate', e.target.value)} min="0" max="100" step="0.5" />
            </div>
          </div>
        </div>
        {error && <div style={{ marginTop: '10px', color: 'var(--danger)', fontSize: '0.8rem' }}>{error}</div>}
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '20px' }}>
          <button onClick={onClose} style={{ padding: '8px 16px', background: 'var(--sidebar)', border: '1px solid var(--border)', borderRadius: '6px', color: 'var(--text)', cursor: 'pointer' }}>Cancel</button>
          <button onClick={save} disabled={saving} style={{ padding: '8px 16px', background: 'var(--primary)', border: 'none', borderRadius: '6px', color: '#fff', cursor: 'pointer', opacity: saving ? 0.7 : 1 }}>
            {saving ? 'Adding...' : 'Add Member'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TeamClient() {
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingRate, setEditingRate] = useState<number | null>(null);
  const [newRate, setNewRate] = useState('');

  const load = async () => {
    const res = await fetch('/api/team');
    if (!res.ok) { setLoading(false); return; }
    const data = await res.json();
    setTeam(data.team || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const toggleActive = async (userId: number) => {
    await fetch('/api/team', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle', userId }),
    });
    load();
  };

  const saveRate = async (userId: number) => {
    await fetch('/api/team', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'commission', userId, commission_rate: parseFloat(newRate) }),
    });
    setEditingRate(null);
    load();
  };

  if (loading) return <div style={{ color: 'var(--muted)', padding: '40px', textAlign: 'center' }}>Loading...</div>;

  const activeMembers = team.filter(m => m.is_active);
  const totalPipeline = activeMembers.reduce((s, m) => s + m.pipeline_value, 0);
  const totalCommission = activeMembers.reduce((s, m) => s + m.total_commission, 0);

  return (
    <div className="fade-in">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: '700' }}>Team</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: '0.875rem' }}>
            {activeMembers.length} active staff members
          </p>
        </div>
        <button onClick={() => setShowAdd(true)} style={{
          padding: '8px 14px', background: 'var(--primary)', border: 'none',
          borderRadius: '6px', color: '#fff', cursor: 'pointer', fontSize: '0.85rem', fontWeight: '600',
        }}>
          + Add Member
        </button>
      </div>

      {/* Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '20px' }}>
        {[
          { label: 'Active Staff', value: activeMembers.length.toString(), color: 'var(--primary)' },
          { label: 'Pipeline Value', value: `£${totalPipeline.toLocaleString()}`, color: 'var(--warning)' },
          { label: 'Total Commission', value: `£${totalCommission.toLocaleString()}`, color: '#A371F7' },
        ].map(card => (
          <div key={card.label} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '16px' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginBottom: '6px' }}>{card.label}</div>
            <div style={{ fontSize: '1.4rem', fontWeight: '700', color: card.color }}>{card.value}</div>
          </div>
        ))}
      </div>

      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Commission Rate</th>
              <th>Clients</th>
              <th>Pipeline Value</th>
              <th>Commission Earned</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {team.map(m => (
              <tr key={m.id} style={{ opacity: m.is_active ? 1 : 0.5 }}>
                <td>
                  <div style={{ fontWeight: '500' }}>{m.name}</div>
                </td>
                <td style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>{m.email}</td>
                <td>
                  <span style={{
                    display: 'inline-block', padding: '2px 8px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '600',
                    background: m.role === 'admin' ? 'rgba(248,81,73,0.15)' : m.role === 'manager' ? 'rgba(210,153,34,0.15)' : 'rgba(47,129,247,0.15)',
                    color: m.role === 'admin' ? 'var(--danger)' : m.role === 'manager' ? 'var(--warning)' : 'var(--primary)',
                  }}>
                    {m.role}
                  </span>
                </td>
                <td>
                  {editingRate === m.id ? (
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <input type="number" value={newRate} onChange={e => setNewRate(e.target.value)}
                        style={{ width: '60px', padding: '3px 6px', fontSize: '0.8rem' }} />
                      <span style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>%</span>
                      <button onClick={() => saveRate(m.id)} style={{ padding: '3px 8px', background: 'var(--success)', border: 'none', borderRadius: '3px', color: '#fff', cursor: 'pointer', fontSize: '0.7rem' }}>✓</button>
                      <button onClick={() => setEditingRate(null)} style={{ padding: '3px 6px', background: 'transparent', border: '1px solid var(--border)', borderRadius: '3px', color: 'var(--muted)', cursor: 'pointer', fontSize: '0.7rem' }}>✕</button>
                    </div>
                  ) : (
                    <button onClick={() => { setEditingRate(m.id); setNewRate(m.commission_rate.toString()); }}
                      style={{ background: 'transparent', border: 'none', color: 'var(--warning)', fontWeight: '600', cursor: 'pointer', fontSize: '0.875rem', padding: 0 }}>
                      {m.commission_rate}%
                    </button>
                  )}
                </td>
                <td style={{ color: 'var(--muted)' }}>{m.client_count}</td>
                <td style={{ fontWeight: '500' }}>£{m.pipeline_value.toLocaleString()}</td>
                <td style={{ color: '#A371F7', fontWeight: '700' }}>£{m.total_commission.toLocaleString()}</td>
                <td>
                  <span style={{
                    display: 'inline-block', padding: '2px 8px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: '600',
                    background: m.is_active ? 'rgba(63,185,80,0.15)' : 'rgba(139,148,158,0.15)',
                    color: m.is_active ? 'var(--success)' : 'var(--muted)',
                  }}>
                    {m.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>
                  <button
                    onClick={() => toggleActive(m.id)}
                    style={{
                      padding: '4px 8px', background: 'var(--sidebar)', border: '1px solid var(--border)',
                      borderRadius: '4px', color: m.is_active ? 'var(--danger)' : 'var(--success)',
                      cursor: 'pointer', fontSize: '0.75rem',
                    }}
                  >
                    {m.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAdd && <AddMemberModal onClose={() => setShowAdd(false)} onSaved={load} />}
    </div>
  );
}
