'use client';

import { useEffect, useState, useCallback } from 'react';

interface ContractRef {
  id: number;
  company: string;
  amount: number;
  status: string;
}

interface MonthData {
  month: string;
  label: string;
  confirmed: number;
  projected: number;
  contracts: ContractRef[];
}

interface AtRisk {
  id: number;
  company_name: string;
  annual_spend: number;
  assigned_name: string | null;
  pipeline_status: string;
}

interface CashflowData {
  months: MonthData[];
  totalConfirmed: number;
  totalProjected: number;
  atRisk: AtRisk[];
  consultants: { id: number; name: string }[];
  userRole: string;
}

function fmt(n: number) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);
}

function currentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export default function CashflowClient() {
  const [data, setData] = useState<CashflowData | null>(null);
  const [loading, setLoading] = useState(true);
  const [consultantFilter, setConsultantFilter] = useState<string>('');
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const url = new URL('/api/cashflow', window.location.origin);
    if (consultantFilter) url.searchParams.set('consultant', consultantFilter);
    const res = await fetch(url.toString());
    if (res.ok) {
      setData(await res.json());
    }
    setLoading(false);
  }, [consultantFilter]);

  useEffect(() => { load(); }, [load]);

  const maxVal = data ? Math.max(...data.months.map(m => m.confirmed + m.projected), 1) : 1;
  const nowYM = currentYearMonth();

  const cardStyle: React.CSSProperties = {
    background: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    padding: '20px',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: '0.7rem',
    color: 'var(--muted)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.08em',
    marginBottom: '4px',
  };

  const thStyle: React.CSSProperties = {
    textAlign: 'left',
    padding: '8px 12px',
    background: 'var(--sidebar)',
    color: 'var(--muted)',
    fontSize: '0.7rem',
    fontWeight: '600',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
    borderBottom: '1px solid var(--border)',
  };

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 style={{ fontSize: '1.4rem', fontWeight: '700', color: 'var(--text)', margin: 0 }}>
            📊 Cashflow Forecast
          </h1>
          <p style={{ color: 'var(--muted)', margin: '4px 0 0', fontSize: '0.875rem' }}>
            12-month rolling commission income projection
          </p>
        </div>
        {data?.userRole !== 'consultant' && data?.consultants && (
          <select
            value={consultantFilter}
            onChange={e => setConsultantFilter(e.target.value)}
            style={{
              background: 'var(--card)',
              border: '1px solid var(--border)',
              color: 'var(--text)',
              borderRadius: '6px',
              padding: '8px 12px',
              fontSize: '0.875rem',
            }}
          >
            <option value="">All Consultants</option>
            {data.consultants.map(c => (
              <option key={c.id} value={String(c.id)}>{c.name}</option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', color: 'var(--muted)', padding: '60px' }}>Loading cashflow data…</div>
      ) : !data ? (
        <div style={{ textAlign: 'center', color: 'var(--danger)', padding: '60px' }}>Failed to load data</div>
      ) : (
        <>
          {/* Summary Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
            <div style={cardStyle}>
              <div style={labelStyle}>Total Confirmed (12mo)</div>
              <div style={{ fontSize: '1.6rem', fontWeight: '700', color: 'var(--success)' }}>
                {fmt(data.totalConfirmed)}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '4px' }}>From active contracts</div>
            </div>
            <div style={cardStyle}>
              <div style={labelStyle}>Total Projected (12mo)</div>
              <div style={{ fontSize: '1.6rem', fontWeight: '700', color: 'var(--warning)' }}>
                {fmt(data.totalProjected)}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '4px' }}>From pending contracts</div>
            </div>
            <div style={cardStyle}>
              <div style={labelStyle}>Combined Forecast</div>
              <div style={{ fontSize: '1.6rem', fontWeight: '700', color: 'var(--primary)' }}>
                {fmt(data.totalConfirmed + data.totalProjected)}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: '4px' }}>
                {data.atRisk.length} deal{data.atRisk.length !== 1 ? 's' : ''} at risk
              </div>
            </div>
          </div>

          {/* Bar Chart */}
          <div style={{ ...cardStyle, marginBottom: '24px' }}>
            <div style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--text)', marginBottom: '16px' }}>
              Monthly Income Forecast
            </div>

            {/* Legend */}
            <div style={{ display: 'flex', gap: '20px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: 'var(--muted)' }}>
                <div style={{ width: '12px', height: '12px', background: 'var(--success)', borderRadius: '2px' }} />
                Confirmed (active)
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', color: 'var(--muted)' }}>
                <div style={{ width: '12px', height: '12px', background: 'rgba(210,153,34,0.3)', borderRadius: '2px', border: '2px dashed var(--warning)', boxSizing: 'border-box' }} />
                Projected (pending)
              </div>
            </div>

            {/* Bars */}
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', height: '160px', padding: '0 4px' }}>
              {data.months.map(m => {
                const total = m.confirmed + m.projected;
                const confirmedH = total > 0 ? Math.max((m.confirmed / maxVal) * 140, m.confirmed > 0 ? 4 : 0) : 0;
                const projectedH = total > 0 ? Math.max((m.projected / maxVal) * 140, m.projected > 0 ? 4 : 0) : 0;
                const isExpanded = expandedMonth === m.month;
                const isCurrent = m.month === nowYM;

                return (
                  <div
                    key={m.month}
                    style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', cursor: 'pointer' }}
                    onClick={() => setExpandedMonth(isExpanded ? null : m.month)}
                    title={`${m.label}: ${fmt(total)}`}
                  >
                    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '140px', gap: '2px' }}>
                      {projectedH > 0 && (
                        <div style={{
                          width: '100%',
                          height: `${projectedH}px`,
                          background: 'repeating-linear-gradient(45deg, rgba(210,153,34,0.6) 0px, rgba(210,153,34,0.6) 4px, transparent 4px, transparent 8px)',
                          backgroundColor: 'rgba(210,153,34,0.15)',
                          borderRadius: '3px 3px 0 0',
                          border: '1px dashed var(--warning)',
                          borderBottom: 'none',
                          transition: 'height 0.3s ease',
                        }} />
                      )}
                      {confirmedH > 0 && (
                        <div style={{
                          width: '100%',
                          height: `${confirmedH}px`,
                          background: isCurrent ? 'var(--success)' : 'rgba(63,185,80,0.75)',
                          borderRadius: projectedH > 0 ? '0' : '3px 3px 0 0',
                          transition: 'height 0.3s ease',
                          outline: isExpanded ? '2px solid var(--primary)' : 'none',
                        }} />
                      )}
                      {total === 0 && (
                        <div style={{ width: '100%', height: '4px', background: 'var(--border)', borderRadius: '2px' }} />
                      )}
                    </div>
                    <div style={{
                      fontSize: '0.6rem',
                      color: isCurrent ? 'var(--primary)' : isExpanded ? 'var(--text)' : 'var(--muted)',
                      marginTop: '6px',
                      textAlign: 'center',
                      fontWeight: isCurrent || isExpanded ? '700' : '400',
                      whiteSpace: 'nowrap',
                    }}>
                      {m.label.split(' ')[0]}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Expanded Month Detail */}
            {expandedMonth && (() => {
              const m = data.months.find(x => x.month === expandedMonth);
              if (!m) return null;
              return (
                <div style={{ marginTop: '16px', padding: '12px', background: 'var(--sidebar)', borderRadius: '6px', border: '1px solid var(--border)' }}>
                  <div style={{ fontWeight: '600', fontSize: '0.875rem', marginBottom: '8px', color: 'var(--text)' }}>
                    {m.label} — {fmt(m.confirmed + m.projected)} total
                    <button onClick={() => setExpandedMonth(null)} style={{ float: 'right', background: 'none', border: 'none', color: 'var(--muted)', cursor: 'pointer', fontSize: '0.875rem' }}>✕</button>
                  </div>
                  {m.contracts.length === 0 ? (
                    <div style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>No income expected this month</div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {m.contracts.map((c, i) => (
                        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                          <span style={{ color: c.status === 'active' ? 'var(--success)' : 'var(--warning)' }}>
                            {c.status === 'active' ? '●' : '◌'} {c.company}
                          </span>
                          <span style={{ color: 'var(--text)' }}>{fmt(c.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Monthly Breakdown Table */}
          <div style={{ ...cardStyle, marginBottom: '24px' }}>
            <div style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--text)', marginBottom: '16px' }}>
              Monthly Breakdown
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', fontSize: '0.875rem' }}>
                <thead>
                  <tr>
                    {['Month', 'Confirmed', 'Projected', 'Total', 'Contracts', 'Running Total'].map(h => (
                      <th key={h} style={thStyle}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    let running = 0;
                    return data.months.map(m => {
                      const total = m.confirmed + m.projected;
                      running += total;
                      const isCurrent = m.month === nowYM;
                      return (
                        <tr key={m.month} style={{ borderBottom: '1px solid var(--border)', background: isCurrent ? 'rgba(47,129,247,0.06)' : 'transparent' }}>
                          <td style={{ padding: '10px 12px', color: isCurrent ? 'var(--primary)' : 'var(--text)', fontWeight: isCurrent ? '600' : '400' }}>
                            {m.label}
                            {isCurrent && <span style={{ marginLeft: '6px', fontSize: '0.65rem', background: 'var(--primary)', color: '#fff', borderRadius: '3px', padding: '1px 5px' }}>NOW</span>}
                          </td>
                          <td style={{ padding: '10px 12px', color: 'var(--success)' }}>
                            {m.confirmed > 0 ? fmt(m.confirmed) : '—'}
                          </td>
                          <td style={{ padding: '10px 12px', color: 'var(--warning)' }}>
                            {m.projected > 0 ? fmt(m.projected) : '—'}
                          </td>
                          <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: '600' }}>
                            {total > 0 ? fmt(total) : '—'}
                          </td>
                          <td style={{ padding: '10px 12px', color: 'var(--muted)', fontSize: '0.8rem' }}>
                            {m.contracts.length > 0 ? (
                              <span title={m.contracts.map(c => c.company).join(', ')}>
                                {m.contracts.length} contract{m.contracts.length !== 1 ? 's' : ''}
                              </span>
                            ) : '—'}
                          </td>
                          <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: '500' }}>
                            {running > 0 ? fmt(running) : '—'}
                          </td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
                <tfoot>
                  <tr style={{ borderTop: '2px solid var(--border)' }}>
                    <td style={{ padding: '10px 12px', fontWeight: '700', color: 'var(--text)' }}>TOTAL</td>
                    <td style={{ padding: '10px 12px', fontWeight: '700', color: 'var(--success)' }}>{fmt(data.totalConfirmed)}</td>
                    <td style={{ padding: '10px 12px', fontWeight: '700', color: 'var(--warning)' }}>{fmt(data.totalProjected)}</td>
                    <td style={{ padding: '10px 12px', fontWeight: '700', color: 'var(--text)' }}>{fmt(data.totalConfirmed + data.totalProjected)}</td>
                    <td /><td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* At Risk Section */}
          {data.atRisk.length > 0 && (
            <div style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                <div style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--warning)' }}>
                  ⚠️ At Risk — Negotiation Pipeline
                </div>
                <div style={{
                  fontSize: '0.7rem',
                  background: 'rgba(210,153,34,0.15)',
                  color: 'var(--warning)',
                  border: '1px solid rgba(210,153,34,0.3)',
                  borderRadius: '4px',
                  padding: '2px 8px',
                }}>
                  {data.atRisk.length} deal{data.atRisk.length !== 1 ? 's' : ''}
                </div>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--muted)', margin: '0 0 12px' }}>
                These clients are in negotiation but haven&apos;t signed yet. Income not included in forecast above.
              </p>
              <table style={{ width: '100%', fontSize: '0.875rem' }}>
                <thead>
                  <tr>
                    {['Client', 'Est. Annual Spend', 'Consultant', 'Stage'].map(h => (
                      <th key={h} style={thStyle}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.atRisk.map(ar => (
                    <tr key={ar.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '10px 12px', color: 'var(--text)', fontWeight: '500' }}>{ar.company_name}</td>
                      <td style={{ padding: '10px 12px', color: 'var(--warning)' }}>{fmt(ar.annual_spend)}</td>
                      <td style={{ padding: '10px 12px', color: 'var(--muted)' }}>{ar.assigned_name ?? '—'}</td>
                      <td style={{ padding: '10px 12px' }}>
                        <span style={{
                          fontSize: '0.7rem',
                          background: 'rgba(210,153,34,0.15)',
                          color: 'var(--warning)',
                          border: '1px solid rgba(210,153,34,0.3)',
                          borderRadius: '4px',
                          padding: '2px 8px',
                          textTransform: 'capitalize',
                        }}>
                          {ar.pipeline_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
