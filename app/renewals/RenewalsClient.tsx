'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import StatusBadge from '@/components/StatusBadge';

interface RenewalClient {
  id: number; company_name: string; contact_name: string; contact_email: string | null;
  current_supplier: string | null; annual_spend: number; contract_end_date: string;
  status: string; assigned_name: string | null; days_remaining: number;
}

function urgencyBg(days: number) {
  if (days <= 30) return { bg: 'rgba(248,81,73,0.08)', border: 'rgba(248,81,73,0.25)', text: 'var(--danger)' };
  if (days <= 60) return { bg: 'rgba(210,153,34,0.08)', border: 'rgba(210,153,34,0.25)', text: 'var(--warning)' };
  return { bg: 'rgba(63,185,80,0.08)', border: 'rgba(63,185,80,0.25)', text: 'var(--success)' };
}

export default function RenewalsClient() {
  const [clients, setClients] = useState<RenewalClient[]>([]);
  const [filter, setFilter] = useState<30 | 60 | 90>(90);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState<number | null>(null);

  const load = async () => {
    const res = await fetch('/api/renewals');
    const data = await res.json();
    setClients(data.clients || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const startRenewal = async (clientId: number) => {
    setStarting(clientId);
    await fetch('/api/renewals', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientId }),
    });
    setStarting(null);
    load();
  };

  const filtered = clients.filter(c => c.days_remaining <= filter);
  const in30 = clients.filter(c => c.days_remaining <= 30);
  const in60 = clients.filter(c => c.days_remaining <= 60 && c.days_remaining > 30);
  const in90 = clients.filter(c => c.days_remaining <= 90 && c.days_remaining > 60);

  return (
    <div className="fade-in">
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: '700' }}>Renewals</h1>
        <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: '0.875rem' }}>
          Clients with contracts expiring in the next 90 days
        </p>
      </div>

      {/* Traffic light summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '20px' }}>
        {[
          { days: 30, label: '🔴 Next 30 days', count: in30.length, color: 'var(--danger)', border: 'rgba(248,81,73,0.3)' },
          { days: 60, label: '🟡 31–60 days', count: in60.length, color: 'var(--warning)', border: 'rgba(210,153,34,0.3)' },
          { days: 90, label: '🟢 61–90 days', count: in90.length, color: 'var(--success)', border: 'rgba(63,185,80,0.3)' },
        ].map(card => (
          <button
            key={card.days}
            onClick={() => setFilter(card.days as 30 | 60 | 90)}
            style={{
              background: filter === card.days ? `${card.color}22` : 'var(--card)',
              border: `1px solid ${filter === card.days ? card.border : 'var(--border)'}`,
              borderRadius: '10px', padding: '16px', cursor: 'pointer', textAlign: 'left',
              transition: 'all 0.15s',
            }}
          >
            <div style={{ fontSize: '0.8rem', color: 'var(--muted)', marginBottom: '6px' }}>{card.label}</div>
            <div style={{ fontSize: '2rem', fontWeight: '800', color: card.color }}>{card.count}</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>clients</div>
          </button>
        ))}
      </div>

      {/* Filter buttons */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
        {[30, 60, 90].map(d => (
          <button
            key={d}
            onClick={() => setFilter(d as 30 | 60 | 90)}
            style={{
              padding: '6px 14px', borderRadius: '6px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: '500',
              background: filter === d ? 'var(--primary)' : 'var(--card)',
              border: `1px solid ${filter === d ? 'var(--primary)' : 'var(--border)'}`,
              color: filter === d ? '#fff' : 'var(--muted)',
            }}
          >
            Next {d} days
          </button>
        ))}
        <span style={{ color: 'var(--muted)', fontSize: '0.8rem', alignSelf: 'center', marginLeft: '8px' }}>
          {filtered.length} clients shown
        </span>
      </div>

      {/* Table */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '10px', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--muted)' }}>Loading...</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--muted)' }}>
            🎉 No contracts expiring in this period
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Company</th>
                <th>Contact</th>
                <th>Current Supplier</th>
                <th>Annual Spend</th>
                <th>Contract End</th>
                <th>Days Left</th>
                <th>Status</th>
                <th>Assigned</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(c => {
                const u = urgencyBg(c.days_remaining);
                return (
                  <tr key={c.id} style={{ background: u.bg }}>
                    <td>
                      <Link href={`/clients/${c.id}`} style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: '500' }}>
                        {c.company_name}
                      </Link>
                    </td>
                    <td>
                      <div>{c.contact_name}</div>
                      {c.contact_email && <div style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>{c.contact_email}</div>}
                    </td>
                    <td style={{ color: 'var(--muted)' }}>{c.current_supplier || '—'}</td>
                    <td style={{ fontWeight: '500' }}>£{c.annual_spend.toLocaleString()}</td>
                    <td style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>{c.contract_end_date}</td>
                    <td>
                      <span style={{
                        display: 'inline-block', padding: '3px 10px', borderRadius: '12px',
                        background: `${u.text}22`, color: u.text, fontWeight: '700', fontSize: '0.85rem',
                      }}>
                        {c.days_remaining}d
                      </span>
                    </td>
                    <td><StatusBadge status={c.status} /></td>
                    <td style={{ color: 'var(--muted)' }}>{c.assigned_name || '—'}</td>
                    <td>
                      {c.status !== 'renewal_due' ? (
                        <button
                          onClick={() => startRenewal(c.id)}
                          disabled={starting === c.id}
                          style={{
                            padding: '4px 10px', background: 'var(--primary)', border: 'none',
                            borderRadius: '4px', color: '#fff', cursor: 'pointer', fontSize: '0.75rem',
                            opacity: starting === c.id ? 0.5 : 1,
                          }}
                        >
                          {starting === c.id ? '...' : 'Start Renewal'}
                        </button>
                      ) : (
                        <span style={{ fontSize: '0.75rem', color: '#A371F7', fontWeight: '600' }}>In Progress</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
