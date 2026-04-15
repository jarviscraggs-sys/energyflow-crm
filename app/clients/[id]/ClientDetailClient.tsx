'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import StatusBadge from '@/components/StatusBadge';

interface ClientData {
  id: number; company_name: string; contact_name: string; contact_email: string | null;
  contact_phone: string | null; address: string | null; industry: string | null;
  annual_spend: number; current_supplier: string | null; contract_end_date: string | null;
  status: string; assigned_name: string | null; assigned_to: number | null; notes: string | null;
}
interface Contract {
  id: number; supplier: string; contract_value: number; commission_amount: number;
  commission_rate: number; status: string; start_date: string | null; end_date: string | null;
  payment_terms: string;
}
interface Activity {
  id: number; type: string; description: string; user_name: string; created_at: string;
}
interface Reminder {
  id: number; message: string; due_date: string; is_done: number;
}
interface User { id: number; name: string; }

interface DetailData {
  client: ClientData;
  contracts: Contract[];
  activities: Activity[];
  reminders: Reminder[];
  users: User[];
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
}

const ACTIVITY_ICONS: Record<string, string> = {
  call: '📞', email: '✉️', meeting: '🤝', note: '📝', quote_sent: '📄', contract_signed: '✅',
};

const STATUS_OPTIONS = ['lead','contacted','proposal','negotiation','won','lost','renewal_due'];

const PAYMENT_LABELS: Record<string, string> = {
  '80_20_eoc': '80/20 EOC', '40_40_20': '40/40/20', '20_60_20': '20/60/20',
  'monthly_residual': 'Monthly Residual', 'quarterly_residual': 'Quarterly Residual',
};

export default function ClientDetailClient({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [data, setData] = useState<DetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'overview' | 'contracts' | 'activity' | 'reminders'>('overview');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Partial<ClientData>>({});
  const [activityForm, setActivityForm] = useState({ type: 'note', description: '' });
  const [addingActivity, setAddingActivity] = useState(false);
  const [reminderForm, setReminderForm] = useState({ message: '', due_date: '' });
  const [addingReminder, setAddingReminder] = useState(false);

  const load = async () => {
    const res = await fetch(`/api/clients/${clientId}`);
    if (!res.ok) { router.push('/clients'); return; }
    const d = await res.json();
    setData(d);
    setForm(d.client);
    setLoading(false);
  };

  useEffect(() => { load(); }, [clientId]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await fetch(`/api/clients/${clientId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    setSaving(false);
    setEditing(false);
    load();
  };

  const addActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/activities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: Number(clientId), ...activityForm }),
    });
    setActivityForm({ type: 'note', description: '' });
    setAddingActivity(false);
    load();
  };

  const addReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: Number(clientId), ...reminderForm }),
    });
    setReminderForm({ message: '', due_date: '' });
    setAddingReminder(false);
    load();
  };

  const startRenewal = async () => {
    await fetch('/api/renewals', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId: Number(clientId) }),
    });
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
  const card: React.CSSProperties = {
    background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '20px 24px',
  };

  if (loading) return <div style={{ padding: '40px', textAlign: 'center', color: 'var(--muted)' }}>Loading…</div>;
  if (!data) return <div style={{ padding: '40px', color: 'var(--danger)' }}>Client not found.</div>;

  const { client, contracts, activities, reminders, users } = data;

  return (
    <div>
      {/* Back + Header */}
      <div style={{ marginBottom: '20px' }}>
        <button onClick={() => router.push('/clients')} style={{ background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', fontSize: '0.85rem', padding: 0, marginBottom: '12px' }}>
          ← Back to Clients
        </button>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text)', margin: 0 }}>{client.company_name}</h1>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginTop: '6px' }}>
              <StatusBadge status={client.status} />
              <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>{client.contact_name}</span>
              {client.assigned_name && <span style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>· {client.assigned_name}</span>}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            {client.status !== 'renewal_due' && client.contract_end_date && (
              <button onClick={startRenewal} style={{ background: 'var(--warning)', border: 'none', color: '#000', borderRadius: '6px', padding: '8px 14px', fontSize: '0.8rem', fontWeight: '600', cursor: 'pointer' }}>
                Start Renewal
              </button>
            )}
            <button onClick={() => setEditing(v => !v)} style={{ background: editing ? 'var(--sidebar)' : 'var(--primary)', border: '1px solid var(--border)', color: editing ? 'var(--text)' : '#fff', borderRadius: '6px', padding: '8px 16px', fontSize: '0.875rem', fontWeight: '600', cursor: 'pointer' }}>
              {editing ? 'Cancel' : '✏️ Edit'}
            </button>
          </div>
        </div>
      </div>

      {/* Edit form */}
      {editing && (
        <form onSubmit={saveClient} style={{ ...card, marginBottom: '20px' }}>
          <div style={{ fontWeight: '600', color: 'var(--text)', marginBottom: '16px' }}>Edit Client</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
            {[
              ['company_name', 'Company Name'],
              ['contact_name', 'Contact Name'],
              ['contact_email', 'Email'],
              ['contact_phone', 'Phone'],
              ['industry', 'Industry'],
              ['annual_spend', 'Annual Spend (£)'],
              ['current_supplier', 'Current Supplier'],
              ['contract_end_date', 'Contract End Date'],
              ['address', 'Address'],
            ].map(([k, label]) => (
              <div key={k}>
                <label style={labelStyle}>{label}</label>
                <input
                  type={k === 'contract_end_date' ? 'date' : k === 'annual_spend' ? 'number' : 'text'}
                  value={String((form as Record<string, unknown>)[k] ?? '')}
                  onChange={e => setForm(f => ({ ...f, [k]: e.target.value }))}
                  style={inputStyle}
                />
              </div>
            ))}
            <div>
              <label style={labelStyle}>Status</label>
              <select value={form.status ?? 'lead'} onChange={e => setForm(f => ({ ...f, status: e.target.value }))} style={inputStyle}>
                {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Assigned To</label>
              <select value={String(form.assigned_to ?? '')} onChange={e => setForm(f => ({ ...f, assigned_to: Number(e.target.value) || null }))} style={inputStyle}>
                <option value="">Unassigned</option>
                {users.map(u => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
              </select>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={labelStyle}>Notes</label>
              <textarea value={String(form.notes ?? '')} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: '10px', marginTop: '16px', justifyContent: 'flex-end' }}>
            <button type="button" onClick={() => setEditing(false)} style={{ background: 'var(--sidebar)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: '6px', padding: '8px 16px', cursor: 'pointer', fontSize: '0.875rem' }}>Cancel</button>
            <button type="submit" disabled={saving} style={{ background: 'var(--primary)', border: 'none', color: '#fff', borderRadius: '6px', padding: '8px 18px', fontWeight: '600', cursor: 'pointer', fontSize: '0.875rem' }}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        {(['overview', 'contracts', 'activity', 'reminders'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              background: tab === t ? 'var(--primary)' : 'var(--card)',
              border: '1px solid var(--border)',
              color: tab === t ? '#fff' : 'var(--text)',
              borderRadius: '6px', padding: '7px 14px', fontSize: '0.82rem',
              fontWeight: '600', cursor: 'pointer', textTransform: 'capitalize',
            }}
          >
            {t === 'overview' ? '📋 Overview'
              : t === 'contracts' ? `📄 Contracts (${contracts.length})`
              : t === 'activity' ? `⚡ Activity (${activities.length})`
              : `🔔 Reminders (${reminders.length})`}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <div style={card}>
            <div style={{ fontWeight: '600', color: 'var(--text)', marginBottom: '14px' }}>Contact Details</div>
            {[
              ['Contact', client.contact_name],
              ['Email', client.contact_email],
              ['Phone', client.contact_phone],
              ['Address', client.address],
              ['Industry', client.industry],
            ].map(([label, value]) => value ? (
              <div key={label} style={{ marginBottom: '10px' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: '600' }}>{label}</div>
                <div style={{ fontSize: '0.875rem', color: 'var(--text)', marginTop: '2px' }}>{value}</div>
              </div>
            ) : null)}
          </div>
          <div style={card}>
            <div style={{ fontWeight: '600', color: 'var(--text)', marginBottom: '14px' }}>Energy Details</div>
            {[
              ['Annual Spend', fmt(client.annual_spend)],
              ['Current Supplier', client.current_supplier],
              ['Contract End', client.contract_end_date ? new Date(client.contract_end_date).toLocaleDateString('en-GB') : null],
              ['Assigned To', client.assigned_name],
            ].map(([label, value]) => value ? (
              <div key={label} style={{ marginBottom: '10px' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: '600' }}>{label}</div>
                <div style={{ fontSize: '0.875rem', color: 'var(--text)', fontWeight: label === 'Annual Spend' ? '700' : 'normal', marginTop: '2px' }}>{value}</div>
              </div>
            ) : null)}
            {client.notes && (
              <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: '600', marginBottom: '4px' }}>Notes</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text)', lineHeight: 1.5 }}>{client.notes}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'contracts' && (
        <div style={card}>
          {contracts.length === 0 ? (
            <div style={{ color: 'var(--muted)', textAlign: 'center', padding: '20px' }}>No contracts yet. <a href="/contracts/new" style={{ color: 'var(--primary)' }}>Add one →</a></div>
          ) : contracts.map(c => {
            let termsLabel = '—';
            try { const t = JSON.parse(c.payment_terms); termsLabel = PAYMENT_LABELS[t.type] ?? t.type; } catch {}
            return (
              <div key={c.id} style={{ padding: '14px', background: 'var(--sidebar)', borderRadius: '8px', marginBottom: '10px', border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontWeight: '700', color: 'var(--text)', fontSize: '0.95rem' }}>{c.supplier}</span>
                  <StatusBadge status={c.status} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                  {[
                    ['Value', fmt(c.contract_value)],
                    ['Commission', fmt(c.commission_amount)],
                    ['Rate', `${c.commission_rate}%`],
                    ['Payment', termsLabel],
                  ].map(([l, v]) => (
                    <div key={l}>
                      <div style={{ fontSize: '0.7rem', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{l}</div>
                      <div style={{ fontSize: '0.85rem', color: l === 'Commission' ? 'var(--success)' : 'var(--text)', fontWeight: '600' }}>{v}</div>
                    </div>
                  ))}
                </div>
                {(c.start_date || c.end_date) && (
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: '8px' }}>
                    {c.start_date && new Date(c.start_date).toLocaleDateString('en-GB')}
                    {c.end_date && ` → ${new Date(c.end_date).toLocaleDateString('en-GB')}`}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'activity' && (
        <div style={card}>
          {/* Add activity */}
          {addingActivity ? (
            <form onSubmit={addActivity} style={{ marginBottom: '16px', padding: '14px', background: 'var(--sidebar)', borderRadius: '8px', border: '1px solid var(--border)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '10px', marginBottom: '10px' }}>
                <div>
                  <label style={labelStyle}>Type</label>
                  <select value={activityForm.type} onChange={e => setActivityForm(f => ({ ...f, type: e.target.value }))} style={inputStyle}>
                    {['call','email','meeting','note','quote_sent'].map(t => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Description *</label>
                  <input required value={activityForm.description} onChange={e => setActivityForm(f => ({ ...f, description: e.target.value }))} style={inputStyle} placeholder="What happened?" />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setAddingActivity(false)} style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: '6px', padding: '7px 14px', cursor: 'pointer', fontSize: '0.85rem' }}>Cancel</button>
                <button type="submit" style={{ background: 'var(--primary)', border: 'none', color: '#fff', borderRadius: '6px', padding: '7px 14px', fontWeight: '600', cursor: 'pointer', fontSize: '0.85rem' }}>Log Activity</button>
              </div>
            </form>
          ) : (
            <button onClick={() => setAddingActivity(true)} style={{ background: 'var(--primary)', border: 'none', color: '#fff', borderRadius: '6px', padding: '8px 16px', fontSize: '0.85rem', fontWeight: '600', cursor: 'pointer', marginBottom: '16px' }}>
              + Log Activity
            </button>
          )}
          {activities.length === 0 ? (
            <div style={{ color: 'var(--muted)', textAlign: 'center', padding: '20px' }}>No activity logged yet.</div>
          ) : activities.map(a => (
            <div key={a.id} style={{ display: 'flex', gap: '12px', marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid var(--border)' }}>
              <span style={{ fontSize: '1.3rem', lineHeight: 1.3 }}>{ACTIVITY_ICONS[a.type] ?? '•'}</span>
              <div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text)', lineHeight: 1.5 }}>{a.description}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '3px' }}>
                  {a.user_name} · {new Date(a.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'reminders' && (
        <div style={card}>
          {addingReminder ? (
            <form onSubmit={addReminder} style={{ marginBottom: '16px', padding: '14px', background: 'var(--sidebar)', borderRadius: '8px', border: '1px solid var(--border)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px', marginBottom: '10px' }}>
                <div>
                  <label style={labelStyle}>Reminder *</label>
                  <input required value={reminderForm.message} onChange={e => setReminderForm(f => ({ ...f, message: e.target.value }))} style={inputStyle} placeholder="What to do?" />
                </div>
                <div>
                  <label style={labelStyle}>Due Date *</label>
                  <input required type="date" value={reminderForm.due_date} onChange={e => setReminderForm(f => ({ ...f, due_date: e.target.value }))} style={inputStyle} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                <button type="button" onClick={() => setAddingReminder(false)} style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text)', borderRadius: '6px', padding: '7px 14px', cursor: 'pointer', fontSize: '0.85rem' }}>Cancel</button>
                <button type="submit" style={{ background: 'var(--primary)', border: 'none', color: '#fff', borderRadius: '6px', padding: '7px 14px', fontWeight: '600', cursor: 'pointer', fontSize: '0.85rem' }}>Add Reminder</button>
              </div>
            </form>
          ) : (
            <button onClick={() => setAddingReminder(true)} style={{ background: 'var(--primary)', border: 'none', color: '#fff', borderRadius: '6px', padding: '8px 16px', fontSize: '0.85rem', fontWeight: '600', cursor: 'pointer', marginBottom: '16px' }}>
              + Add Reminder
            </button>
          )}
          {reminders.length === 0 ? (
            <div style={{ color: 'var(--muted)', textAlign: 'center', padding: '20px' }}>No reminders set.</div>
          ) : reminders.map(r => (
            <div key={r.id} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '12px 14px', background: r.is_done ? 'var(--sidebar)' : 'rgba(47,129,247,0.07)',
              border: `1px solid ${r.is_done ? 'var(--border)' : 'rgba(47,129,247,0.2)'}`,
              borderRadius: '7px', marginBottom: '8px', opacity: r.is_done ? 0.5 : 1,
            }}>
              <div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text)', textDecoration: r.is_done ? 'line-through' : 'none' }}>{r.message}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '2px' }}>
                  Due: {new Date(r.due_date).toLocaleDateString('en-GB')}
                </div>
              </div>
              {!r.is_done && (
                <button
                  onClick={async () => {
                    await fetch('/api/reminders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'done', id: r.id }) });
                    load();
                  }}
                  style={{ background: 'var(--success)', border: 'none', color: '#fff', borderRadius: '5px', padding: '5px 12px', fontSize: '0.78rem', cursor: 'pointer' }}
                >
                  Done
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
