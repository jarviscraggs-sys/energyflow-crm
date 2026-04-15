const STATUS_STYLES: Record<string, { bg: string; color: string; label: string }> = {
  lead:         { bg: 'rgba(139,148,158,0.15)', color: '#8B949E', label: 'Lead' },
  contacted:    { bg: 'rgba(47,129,247,0.15)',  color: '#2F81F7', label: 'Contacted' },
  proposal:     { bg: 'rgba(210,153,34,0.15)',  color: '#D29922', label: 'Proposal' },
  negotiation:  { bg: 'rgba(230,130,50,0.15)',  color: '#E07A30', label: 'Negotiation' },
  won:          { bg: 'rgba(63,185,80,0.15)',   color: '#3FB950', label: 'Won' },
  lost:         { bg: 'rgba(248,81,73,0.15)',   color: '#F85149', label: 'Lost' },
  renewal_due:  { bg: 'rgba(163,113,247,0.15)', color: '#A371F7', label: 'Renewal Due' },
  // Contract statuses
  pending:      { bg: 'rgba(210,153,34,0.15)',  color: '#D29922', label: 'Pending' },
  active:       { bg: 'rgba(63,185,80,0.15)',   color: '#3FB950', label: 'Active' },
  expired:      { bg: 'rgba(139,148,158,0.15)', color: '#8B949E', label: 'Expired' },
  cancelled:    { bg: 'rgba(248,81,73,0.15)',   color: '#F85149', label: 'Cancelled' },
};

export default function StatusBadge({ status }: { status: string }) {
  const s = STATUS_STYLES[status] || { bg: 'rgba(139,148,158,0.15)', color: '#8B949E', label: status };
  return (
    <span style={{
      display: 'inline-block',
      padding: '2px 8px',
      borderRadius: '12px',
      background: s.bg,
      color: s.color,
      fontSize: '0.75rem',
      fontWeight: '600',
      whiteSpace: 'nowrap',
    }}>
      {s.label}
    </span>
  );
}
