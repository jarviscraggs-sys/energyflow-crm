'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface ContractRow {
  id: number;
  commission_amount: number;
  commission_rate: number;
  contract_value: number;
  status: string;
  start_date: string | null;
  end_date: string | null;
  supplier: string;
  company_name: string;
  client_id: number;
  consultant_name: string | null;
  consultant_id: number | null;
}

interface ConsultantRow {
  id: number;
  name: string;
  commission_rate: number;
  total_commission: number;
  total_value: number;
  contract_count: number;
}

interface CommissionData {
  thisMonth: number;
  thisQuarter: number;
  thisYear: number;
  contracts: ContractRow[];
  consultantBreakdown: ConsultantRow[] | null;
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
}

export default function CommissionClient() {
  const [data, setData] = useState<CommissionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'overview' | 'breakdown'>('overview');

  useEffect(() => {
    fetch('/api/commission')
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const card: React.CSSProperties = {
    background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '20px 24px',
  };

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '200px', color: 'var(--muted)' }}>
      Loading commission data…
    </div>
  );

  if (!data) return <div style={{ color: 'var(--danger)', padding: '40px' }}>Failed to load commission data.</div>;

  const stats = [
    { label: 'This Month', value: fmt(data.thisMonth), icon: '📅' },
    { label: 'This Quarter', value: fmt(data.thisQuarter), icon: '📊' },
    { label: 'This Year', value: fmt(data.thisYear), icon: '🏆' },
  ];

  return (
    <div>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '1.4rem', fontWeight: '700', color: 'var(--text)', margin: 0 }}>💰 Commission</h1>
        <p style={{ color: 'var(--muted)', margin: '4px 0 0', fontSize: '0.875rem' }}>Commission earned across active and expired contracts</p>
      </div>

      {/* Summary stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
        {stats.map(s => (
          <div key={s.label} style={card}>
            <div style={{ fontSize: '1.5rem', marginBottom: '8px' }}>{s.icon}</div>
            <div style={{ fontSize: '1.7rem', fontWeight: '700', color: 'var(--success)', lineHeight: 1 }}>{s.value}</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: '6px' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        {(['overview', 'breakdown'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              background: tab === t ? 'var(--primary)' : 'var(--card)',
              border: '1px solid var(--border)',
              color: tab === t ? '#fff' : 'var(--text)',
              borderRadius: '6px',
              padding: '7px 16px',
              fontSize: '0.85rem',
              fontWeight: '600',
              cursor: 'pointer',
              textTransform: 'capitalize',
            }}
          >
            {t === 'overview' ? '📄 Contracts' : '👥 By Consultant'}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
          {data.contracts.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--muted)' }}>No contracts found.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['Client', 'Supplier', 'Contract Value', 'Commission', 'Rate', 'Consultant', 'Period', 'Status'].map(h => (
                    <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: 'var(--muted)', fontWeight: '600', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.contracts.map((c, i) => (
                  <tr key={c.id} style={{ borderBottom: i < data.contracts.length - 1 ? '1px solid var(--border)' : 'none' }}>
                    <td style={{ padding: '11px 14px' }}>
                      <Link href={`/clients/${c.client_id}`} style={{ color: 'var(--primary)', fontWeight: '600', textDecoration: 'none' }}>
                        {c.company_name}
                      </Link>
                    </td>
                    <td style={{ padding: '11px 14px', color: 'var(--text)' }}>{c.supplier}</td>
                    <td style={{ padding: '11px 14px', color: 'var(--text)', fontWeight: '600' }}>{fmt(c.contract_value)}</td>
                    <td style={{ padding: '11px 14px', color: 'var(--success)', fontWeight: '700' }}>{fmt(c.commission_amount)}</td>
                    <td style={{ padding: '11px 14px', color: 'var(--muted)' }}>{c.commission_rate}%</td>
                    <td style={{ padding: '11px 14px', color: 'var(--muted)' }}>{c.consultant_name ?? '—'}</td>
                    <td style={{ padding: '11px 14px', color: 'var(--muted)', fontSize: '0.78rem' }}>
                      {c.start_date ? new Date(c.start_date).toLocaleDateString('en-GB') : '—'}
                      {c.end_date && <> → {new Date(c.end_date).toLocaleDateString('en-GB')}</>}
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <span style={{
                        fontSize: '0.75rem', fontWeight: '600', padding: '3px 8px', borderRadius: '5px',
                        background: c.status === 'active' ? 'rgba(63,185,80,0.15)' : 'rgba(100,100,100,0.15)',
                        color: c.status === 'active' ? 'var(--success)' : 'var(--muted)',
                      }}>
                        {c.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'breakdown' && data.consultantBreakdown && (
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Consultant', 'Contracts', 'Total Value', 'Total Commission', 'Rate'].map(h => (
                  <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: 'var(--muted)', fontWeight: '600', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.consultantBreakdown.map((c, i) => (
                <tr key={c.id} style={{ borderBottom: i < (data.consultantBreakdown?.length ?? 0) - 1 ? '1px solid var(--border)' : 'none' }}>
                  <td style={{ padding: '11px 14px', color: 'var(--text)', fontWeight: '600' }}>{c.name}</td>
                  <td style={{ padding: '11px 14px', color: 'var(--muted)' }}>{c.contract_count}</td>
                  <td style={{ padding: '11px 14px', color: 'var(--text)' }}>{fmt(c.total_value)}</td>
                  <td style={{ padding: '11px 14px', color: 'var(--success)', fontWeight: '700' }}>{fmt(c.total_commission)}</td>
                  <td style={{ padding: '11px 14px', color: 'var(--muted)' }}>{c.commission_rate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'breakdown' && !data.consultantBreakdown && (
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', padding: '40px', textAlign: 'center', color: 'var(--muted)' }}>
          Consultant breakdown is only available to admins and managers.
        </div>
      )}
    </div>
  );
}
