'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import StatusBadge from '@/components/StatusBadge';

interface SessionPayload {
  userId: number;
  email: string;
  name: string;
  role: 'admin' | 'manager' | 'consultant';
  commissionRate: number;
}

interface DashboardData {
  totalClients: number;
  activePipeline: number;
  monthRevenue: number;
  commissionEarned: number;
  pipelineBreakdown: { status: string; count: number }[];
  expiringContracts: {
    id: number; company_name: string; contact_name: string; contract_end_date: string;
    status: string; current_supplier: string | null; assigned_name: string | null;
  }[];
  recentActivities: {
    id: number; type: string; description: string;
    user_name: string; company_name: string; created_at: string; client_id: number;
  }[];
  reminders: { id: number; message: string; due_date: string; company_name: string | null; client_id: number | null }[];
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
}

function daysUntil(dateStr: string) {
  const diff = new Date(dateStr).getTime() - Date.now();
  return Math.ceil(diff / 86400000);
}

function activityIcon(type: string) {
  const icons: Record<string, string> = {
    call: '📞', email: '✉️', meeting: '🤝', note: '📝',
    quote_sent: '📄', contract_signed: '✅',
  };
  return icons[type] ?? '•';
}

const STATUS_LABELS: Record<string, string> = {
  lead: 'Lead', contacted: 'Contacted', proposal: 'Proposal',
  negotiation: 'Negotiation', won: 'Won', lost: 'Lost', renewal_due: 'Renewal Due',
};

export default function DashboardClient({ session }: { session: SessionPayload }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dismissing, setDismissing] = useState<number | null>(null);

  useEffect(() => {
    fetch('/api/dashboard')
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const dismissReminder = async (id: number) => {
    setDismissing(id);
    await fetch('/api/reminders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'done', id }),
    });
    setData(prev => prev ? { ...prev, reminders: prev.reminders.filter(r => r.id !== id) } : prev);
    setDismissing(null);
  };

  const card: React.CSSProperties = {
    background: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: '10px',
    padding: '20px 24px',
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '200px', color: 'var(--muted)' }}>
        Loading dashboard…
      </div>
    );
  }

  if (!data) {
    return <div style={{ color: 'var(--danger)', padding: '40px' }}>Failed to load dashboard data.</div>;
  }

  const stats = [
    { label: 'Total Clients', value: String(data.totalClients), icon: '🏢', sub: 'in CRM' },
    { label: 'Active Pipeline', value: String(data.activePipeline), icon: '📊', sub: 'prospects' },
    { label: 'Month Revenue', value: fmt(data.monthRevenue), icon: '💷', sub: 'active contracts' },
    { label: 'My Commission', value: fmt(data.commissionEarned), icon: '💰', sub: 'this month' },
  ];

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: '28px' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text)', margin: 0 }}>
          👋 Welcome back, {session.name.split(' ')[0]}
        </h1>
        <p style={{ color: 'var(--muted)', margin: '4px 0 0', fontSize: '0.875rem' }}>
          {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
        {stats.map(s => (
          <div key={s.label} style={card}>
            <div style={{ fontSize: '1.5rem', marginBottom: '8px' }}>{s.icon}</div>
            <div style={{ fontSize: '1.6rem', fontWeight: '700', color: 'var(--text)', lineHeight: 1 }}>{s.value}</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginTop: '4px' }}>{s.label}</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--border)', marginTop: '2px' }}>{s.sub}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
        {/* Renewals due */}
        <div style={card}>
          <div style={{ fontWeight: '600', color: 'var(--text)', marginBottom: '14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span>🔔 Renewals Due (90 days)</span>
            <Link href="/renewals" style={{ fontSize: '0.75rem', color: 'var(--primary)', textDecoration: 'none' }}>View all →</Link>
          </div>
          {data.expiringContracts.length === 0 && (
            <div style={{ color: 'var(--muted)', fontSize: '0.875rem' }}>No renewals in the next 90 days.</div>
          )}
          {data.expiringContracts.map(c => {
            const days = daysUntil(c.contract_end_date);
            const urgent = days <= 30;
            return (
              <Link key={c.id} href={`/clients/${c.id}`} style={{ textDecoration: 'none' }}>
                <div style={{
                  padding: '10px 12px',
                  borderRadius: '6px',
                  marginBottom: '8px',
                  background: urgent ? 'rgba(248,81,73,0.07)' : 'rgba(210,153,34,0.07)',
                  border: `1px solid ${urgent ? 'rgba(248,81,73,0.2)' : 'rgba(210,153,34,0.2)'}`,
                  cursor: 'pointer',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: '600', color: 'var(--text)' }}>{c.company_name}</span>
                    <span style={{ fontSize: '0.75rem', fontWeight: '700', color: urgent ? 'var(--danger)' : 'var(--warning)' }}>
                      {days <= 0 ? 'Overdue' : `${days}d`}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '2px' }}>
                    {c.current_supplier ?? 'Unknown supplier'} · {c.assigned_name ?? 'Unassigned'}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Pipeline breakdown */}
        <div style={card}>
          <div style={{ fontWeight: '600', color: 'var(--text)', marginBottom: '14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span>📈 Pipeline Breakdown</span>
            <Link href="/clients" style={{ fontSize: '0.75rem', color: 'var(--primary)', textDecoration: 'none' }}>View all →</Link>
          </div>
          {data.pipelineBreakdown.map(({ status, count }) => {
            const total = data.pipelineBreakdown.reduce((s, x) => s + x.count, 0);
            const pct = total > 0 ? Math.round((count / total) * 100) : 0;
            return (
              <div key={status} style={{ marginBottom: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '0.8rem' }}>
                  <span style={{ color: 'var(--text)' }}>{STATUS_LABELS[status] ?? status}</span>
                  <span style={{ color: 'var(--muted)' }}>{count} ({pct}%)</span>
                </div>
                <div style={{ height: '6px', background: 'var(--border)', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${pct}%`, background: 'var(--primary)', borderRadius: '3px' }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
        {/* Recent activity */}
        <div style={card}>
          <div style={{ fontWeight: '600', color: 'var(--text)', marginBottom: '14px' }}>⚡ Recent Activity</div>
          {data.recentActivities.length === 0 && (
            <div style={{ color: 'var(--muted)', fontSize: '0.875rem' }}>No recent activity.</div>
          )}
          {data.recentActivities.map(a => (
            <Link key={a.id} href={`/clients/${a.client_id}`} style={{ textDecoration: 'none' }}>
              <div style={{ display: 'flex', gap: '10px', marginBottom: '10px', cursor: 'pointer' }}>
                <span style={{ fontSize: '1.1rem', lineHeight: 1.3 }}>{activityIcon(a.type)}</span>
                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text)', fontWeight: '600' }}>{a.company_name}</div>
                  <div style={{ fontSize: '0.77rem', color: 'var(--muted)', marginTop: '1px', lineHeight: 1.4 }}>
                    {a.description.length > 80 ? a.description.slice(0, 80) + '…' : a.description}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--border)', marginTop: '2px' }}>
                    {a.user_name} · {new Date(a.created_at).toLocaleDateString('en-GB')}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* Today's reminders */}
        <div style={card}>
          <div style={{ fontWeight: '600', color: 'var(--text)', marginBottom: '14px' }}>
            ✅ Today&apos;s Reminders
            {data.reminders.length > 0 && (
              <span style={{
                marginLeft: '8px', background: 'var(--danger)', color: '#fff',
                borderRadius: '99px', fontSize: '0.7rem', padding: '1px 7px', fontWeight: '700',
              }}>{data.reminders.length}</span>
            )}
          </div>
          {data.reminders.length === 0 && (
            <div style={{ color: 'var(--muted)', fontSize: '0.875rem' }}>No reminders due today. 🎉</div>
          )}
          {data.reminders.map(r => (
            <div key={r.id} style={{
              padding: '10px 12px',
              borderRadius: '6px',
              marginBottom: '8px',
              background: 'rgba(47,129,247,0.07)',
              border: '1px solid rgba(47,129,247,0.18)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              gap: '10px',
            }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.83rem', color: 'var(--text)', fontWeight: '600' }}>{r.message}</div>
                {r.company_name && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '2px' }}>{r.company_name}</div>
                )}
              </div>
              <button
                onClick={() => dismissReminder(r.id)}
                disabled={dismissing === r.id}
                style={{
                  background: 'var(--success)', border: 'none', color: '#fff',
                  borderRadius: '5px', padding: '4px 10px', fontSize: '0.75rem',
                  cursor: 'pointer', whiteSpace: 'nowrap', opacity: dismissing === r.id ? 0.6 : 1,
                }}
              >
                Done
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
