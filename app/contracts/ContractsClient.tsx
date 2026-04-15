'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import StatusBadge from '@/components/StatusBadge';

interface Contract {
  id: number;
  client_id: number;
  company_name: string;
  supplier: string;
  contract_value: number;
  commission_rate: number;
  commission_amount: number;
  start_date: string | null;
  end_date: string | null;
  status: string;
  payment_terms: string;
  assigned_name: string | null;
  created_at: string;
}

interface User { id: number; name: string; }

function fmt(n: number) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
}

function paymentTermsLabel(terms: string) {
  try {
    const t = JSON.parse(terms);
    const labels: Record<string, string> = {
      '80_20_eoc': '80/20', '40_40_20': '40/40/20', '20_60_20': '20/60/20',
      'monthly_residual': 'Monthly', 'quarterly_residual': 'Quarterly',
    };
    return labels[t.type] ?? t.type;
  } catch { return '—'; }
}

export default function ContractsClient() {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [totalCommission, setTotalCommission] = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('');

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (assignedFilter) params.set('assignedTo', assignedFilter);
    const res = await fetch(`/api/contracts?${params}`);
    const data = await res.json();
    setContracts(data.contracts ?? []);
    setUsers(data.users ?? []);
    setTotalCommission(data.totalCommission ?? 0);
    setLoading(false);
  }, [statusFilter, assignedFilter]);

  useEffect(() => { load(); }, [load]);

  const inputStyle: React.CSSProperties = {
    background: 'var(--sidebar)', border: '1px solid var(--border)',
    color: 'var(--text)', borderRadius: '6px', padding: '8px 12px', fontSize: '0.875rem',
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '1.4rem', fontWeight: '700', color: 'var(--text)', margin: 0 }}>📄 Contracts</h1>
          <p style={{ color: 'var(--muted)', margin: '4px 0 0', fontSize: '0.875rem' }}>
            {contracts.length} contracts · Total commission: <strong style={{ color: 'var(--success)' }}>{fmt(totalCommission)}</strong>
          </p>
        </div>
        <Link href="/contracts/new" style={{
          background: 'var(--primary)', color: '#fff', textDecoration: 'none',
          borderRadius: '6px', padding: '9px 18px', fontSize: '0.875rem', fontWeight: '600',
        }}>
          + New Contract
        </Link>
      </div>

      {/* Filters */}
      <div style={{
        background: 'var(--card)', border: '1px solid var(--border)',
        borderRadius: '8px', padding: '14px 18px', marginBottom: '16px',
        display: 'flex', gap: '12px', alignItems: 'center',
      }}>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ ...inputStyle, width: '160px' }}>
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="active">Active</option>
          <option value="expired">Expired</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select value={assignedFilter} onChange={e => setAssignedFilter(e.target.value)} style={{ ...inputStyle, width: '180px' }}>
          <option value="">All Consultants</option>
          {users.map(u => <option key={u.id} value={String(u.id)}>{u.name}</option>)}
        </select>
      </div>

      {/* Table */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--muted)' }}>Loading…</div>
        ) : contracts.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--muted)' }}>No contracts found.</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Client', 'Supplier', 'Value', 'Commission', 'Rate', 'Payment', 'Status', 'Dates'].map(h => (
                  <th key={h} style={{ padding: '10px 14px', textAlign: 'left', color: 'var(--muted)', fontWeight: '600', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {contracts.map((c, i) => (
                <tr key={c.id} style={{ borderBottom: i < contracts.length - 1 ? '1px solid var(--border)' : 'none' }}>
                  <td style={{ padding: '11px 14px' }}>
                    <Link href={`/clients/${c.client_id}`} style={{ color: 'var(--primary)', fontWeight: '600', textDecoration: 'none' }}>
                      {c.company_name}
                    </Link>
                    {c.assigned_name && <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>{c.assigned_name}</div>}
                  </td>
                  <td style={{ padding: '11px 14px', color: 'var(--text)' }}>{c.supplier}</td>
                  <td style={{ padding: '11px 14px', color: 'var(--text)', fontWeight: '600' }}>{fmt(c.contract_value)}</td>
                  <td style={{ padding: '11px 14px', color: 'var(--success)', fontWeight: '700' }}>{fmt(c.commission_amount)}</td>
                  <td style={{ padding: '11px 14px', color: 'var(--muted)' }}>{c.commission_rate}%</td>
                  <td style={{ padding: '11px 14px', color: 'var(--muted)' }}>{paymentTermsLabel(c.payment_terms)}</td>
                  <td style={{ padding: '11px 14px' }}><StatusBadge status={c.status} /></td>
                  <td style={{ padding: '11px 14px', color: 'var(--muted)', fontSize: '0.78rem' }}>
                    {c.start_date ? new Date(c.start_date).toLocaleDateString('en-GB') : '—'}
                    {c.end_date && <> → {new Date(c.end_date).toLocaleDateString('en-GB')}</>}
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
