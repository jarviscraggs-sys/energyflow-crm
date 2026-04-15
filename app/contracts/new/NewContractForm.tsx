'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface Client {
  id: number;
  company_name: string;
}

type TermsType = '80_20_eoc' | '40_40_20' | '20_60_20' | 'monthly_residual' | 'quarterly_residual';

interface PaymentTerms {
  type: TermsType;
  months?: number;
  quarters?: number;
}

const PAYMENT_OPTIONS: { value: TermsType; label: string; description: string }[] = [
  { value: '80_20_eoc',          label: '80/20',             description: '80% on signing, 20% at end of contract' },
  { value: '40_40_20',           label: '40/40/20',          description: '40% on signing, 40% at midpoint, 20% at end' },
  { value: '20_60_20',           label: '20/60/20',          description: '20% on signing, 60% at midpoint, 20% at end' },
  { value: 'monthly_residual',   label: 'Monthly Residual',  description: 'Equal monthly payments from live date' },
  { value: 'quarterly_residual', label: 'Quarterly Residual',description: 'Equal quarterly payments from live date' },
];

function fmt(n: number) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
}

function monthsFromNow(n: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + n);
  return d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
}

function PaymentPreview({ value, terms }: { value: number; terms: PaymentTerms }) {
  if (!value || value <= 0) return null;

  const rows: { label: string; amount: number; when: string }[] = [];

  switch (terms.type) {
    case '80_20_eoc':
      rows.push({ label: 'On signing',      amount: value * 0.8, when: 'Now' });
      rows.push({ label: 'End of contract', amount: value * 0.2, when: 'At EOC' });
      break;
    case '40_40_20':
      rows.push({ label: 'On signing',      amount: value * 0.4, when: 'Now' });
      rows.push({ label: 'At midpoint',     amount: value * 0.4, when: 'Midpoint' });
      rows.push({ label: 'End of contract', amount: value * 0.2, when: 'At EOC' });
      break;
    case '20_60_20':
      rows.push({ label: 'On signing',      amount: value * 0.2, when: 'Now' });
      rows.push({ label: 'At midpoint',     amount: value * 0.6, when: 'Midpoint' });
      rows.push({ label: 'End of contract', amount: value * 0.2, when: 'At EOC' });
      break;
    case 'monthly_residual': {
      const months = terms.months ?? 12;
      const monthly = value / months;
      const showMax = Math.min(months, 4);
      for (let i = 0; i < showMax; i++) {
        rows.push({ label: `Month ${i + 1}`, amount: monthly, when: monthsFromNow(i) });
      }
      if (months > 4) {
        rows.push({ label: `…${months - 4} more payments`, amount: monthly * (months - 4), when: '—' });
      }
      break;
    }
    case 'quarterly_residual': {
      const quarters = terms.quarters ?? 4;
      const quarterly = value / quarters;
      for (let i = 0; i < quarters; i++) {
        rows.push({ label: `Quarter ${i + 1}`, amount: quarterly, when: monthsFromNow(i * 3) });
      }
      break;
    }
  }

  return (
    <div style={{
      background: 'rgba(47,129,247,0.08)',
      border: '1px solid rgba(47,129,247,0.25)',
      borderRadius: '8px',
      padding: '14px',
      marginTop: '8px',
    }}>
      <div style={{ fontSize: '0.75rem', fontWeight: '600', color: 'var(--primary)', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        Payment Preview — Based on {fmt(value)} commission
      </div>
      {rows.map((r, i) => (
        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', fontSize: '0.85rem' }}>
          <span style={{ color: 'var(--muted)' }}>
            {r.label}
            <span style={{ color: 'var(--border)', fontSize: '0.75rem', marginLeft: '6px' }}>({r.when})</span>
          </span>
          <span style={{ color: 'var(--text)', fontWeight: '600' }}>{fmt(r.amount)}</span>
        </div>
      ))}
      <div style={{ borderTop: '1px solid var(--border)', marginTop: '8px', paddingTop: '8px', display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
        <span style={{ color: 'var(--text)', fontWeight: '700' }}>Total</span>
        <span style={{ color: 'var(--primary)', fontWeight: '700' }}>{fmt(value)}</span>
      </div>
    </div>
  );
}

export default function NewContractForm() {
  const router = useRouter();
  const [clients, setClients] = useState<Client[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    client_id: '',
    supplier: '',
    contract_value: '',
    commission_rate: '5.0',
    start_date: '',
    end_date: '',
    status: 'pending',
  });

  const [terms, setTerms] = useState<PaymentTerms>({ type: '80_20_eoc' });

  useEffect(() => {
    fetch('/api/clients?limit=200')
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d) setClients(d.clients ?? d ?? []);
      })
      .catch(() => {});
  }, []);

  const commissionAmount = (parseFloat(form.contract_value) || 0) * ((parseFloat(form.commission_rate) || 0) / 100);

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    try {
      const res = await fetch('/api/contracts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          contract_value: parseFloat(form.contract_value) || 0,
          commission_rate: parseFloat(form.commission_rate) || 5,
          commission_amount: commissionAmount,
          payment_terms: JSON.stringify(terms),
        }),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError((d as { error?: string }).error ?? 'Failed to create contract');
        setSaving(false);
        return;
      }

      router.push('/contracts');
    } catch {
      setError('Network error — please try again');
      setSaving(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    background: 'var(--sidebar)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    borderRadius: '6px',
    padding: '9px 12px',
    fontSize: '0.875rem',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '0.75rem',
    color: 'var(--muted)',
    marginBottom: '6px',
    fontWeight: '600',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
  };

  const fieldStyle: React.CSSProperties = { marginBottom: '18px' };

  const sectionStyle: React.CSSProperties = {
    background: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    padding: '24px',
    marginBottom: '16px',
  };

  return (
    <div style={{ maxWidth: '700px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '1.4rem', fontWeight: '700', color: 'var(--text)', margin: 0 }}>
          📄 New Contract
        </h1>
        <p style={{ color: 'var(--muted)', margin: '4px 0 0', fontSize: '0.875rem' }}>
          Record a new energy supply contract
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Contract Details */}
        <div style={sectionStyle}>
          <div style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--text)', marginBottom: '18px' }}>
            Contract Details
          </div>

          <div style={fieldStyle}>
            <label style={labelStyle}>Client *</label>
            <select value={form.client_id} onChange={e => set('client_id', e.target.value)} required style={inputStyle}>
              <option value="">Select a client…</option>
              {clients.map(c => <option key={c.id} value={String(c.id)}>{c.company_name}</option>)}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div style={fieldStyle}>
              <label style={labelStyle}>Supplier *</label>
              <input
                value={form.supplier}
                onChange={e => set('supplier', e.target.value)}
                required
                style={inputStyle}
                placeholder="e.g. Octopus Energy"
              />
            </div>
            <div style={fieldStyle}>
              <label style={labelStyle}>Status</label>
              <select value={form.status} onChange={e => set('status', e.target.value)} style={inputStyle}>
                <option value="pending">Pending</option>
                <option value="active">Active</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div style={fieldStyle}>
              <label style={labelStyle}>Contract Value (£) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.contract_value}
                onChange={e => set('contract_value', e.target.value)}
                required
                style={inputStyle}
                placeholder="0.00"
              />
            </div>
            <div style={fieldStyle}>
              <label style={labelStyle}>Commission Rate (%)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={form.commission_rate}
                onChange={e => set('commission_rate', e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          {commissionAmount > 0 && (
            <div style={{
              background: 'rgba(63,185,80,0.1)',
              border: '1px solid rgba(63,185,80,0.2)',
              borderRadius: '6px',
              padding: '10px 14px',
              fontSize: '0.85rem',
              color: 'var(--success)',
              marginBottom: '18px',
            }}>
              💰 Commission amount: <strong>{fmt(commissionAmount)}</strong>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div style={fieldStyle}>
              <label style={labelStyle}>Start Date</label>
              <input type="date" value={form.start_date} onChange={e => set('start_date', e.target.value)} style={inputStyle} />
            </div>
            <div style={fieldStyle}>
              <label style={labelStyle}>End Date</label>
              <input type="date" value={form.end_date} onChange={e => set('end_date', e.target.value)} style={inputStyle} />
            </div>
          </div>
        </div>

        {/* Payment Terms */}
        <div style={sectionStyle}>
          <div style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--text)', marginBottom: '6px' }}>
            Payment Structure
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--muted)', margin: '0 0 16px' }}>
            How commission payments are scheduled throughout the contract
          </p>

          <div style={fieldStyle}>
            <label style={labelStyle}>Select Payment Structure</label>
            <select
              value={terms.type}
              onChange={e => setTerms({ type: e.target.value as TermsType, months: 12, quarters: 4 })}
              style={inputStyle}
            >
              {PAYMENT_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label} — {o.description}</option>
              ))}
            </select>
          </div>

          {terms.type === 'monthly_residual' && (
            <div style={fieldStyle}>
              <label style={labelStyle}>Number of Months</label>
              <input
                type="number"
                min="1"
                max="60"
                value={terms.months ?? 12}
                onChange={e => setTerms(t => ({ ...t, months: parseInt(e.target.value) || 12 }))}
                style={{ ...inputStyle, maxWidth: '150px' }}
              />
            </div>
          )}

          {terms.type === 'quarterly_residual' && (
            <div style={fieldStyle}>
              <label style={labelStyle}>Number of Quarters</label>
              <input
                type="number"
                min="1"
                max="20"
                value={terms.quarters ?? 4}
                onChange={e => setTerms(t => ({ ...t, quarters: parseInt(e.target.value) || 4 }))}
                style={{ ...inputStyle, maxWidth: '150px' }}
              />
            </div>
          )}

          <div style={{
            fontSize: '0.8rem',
            color: 'var(--muted)',
            background: 'var(--sidebar)',
            borderRadius: '6px',
            padding: '10px 14px',
            marginBottom: '12px',
          }}>
            {PAYMENT_OPTIONS.find(o => o.value === terms.type)?.description}
          </div>

          <PaymentPreview value={commissionAmount} terms={terms} />
        </div>

        {error && (
          <div style={{
            background: 'rgba(248,81,73,0.1)',
            border: '1px solid rgba(248,81,73,0.3)',
            borderRadius: '6px',
            padding: '10px 14px',
            color: 'var(--danger)',
            fontSize: '0.875rem',
            marginBottom: '16px',
          }}>
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={() => router.back()}
            style={{
              background: 'var(--card)',
              border: '1px solid var(--border)',
              color: 'var(--text)',
              borderRadius: '6px',
              padding: '9px 20px',
              fontSize: '0.875rem',
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            style={{
              background: 'var(--primary)',
              border: 'none',
              color: '#fff',
              borderRadius: '6px',
              padding: '9px 24px',
              fontSize: '0.875rem',
              fontWeight: '600',
              cursor: saving ? 'not-allowed' : 'pointer',
              opacity: saving ? 0.7 : 1,
            }}
          >
            {saving ? 'Saving…' : 'Create Contract'}
          </button>
        </div>
      </form>
    </div>
  );
}
