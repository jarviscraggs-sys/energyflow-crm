'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

interface SidebarProps {
  user: {
    name: string;
    email: string;
    role: string;
  };
}

const navItems = [
  { href: '/', label: 'Dashboard', icon: '⊞' },
  { href: '/clients', label: 'Clients', icon: '👥' },
  { href: '/contracts', label: 'Contracts', icon: '📄' },
  { href: '/renewals', label: 'Renewals', icon: '🔄' },
  { href: '/cashflow', label: 'Cashflow', icon: '📊' },
  { href: '/commission', label: 'Commission', icon: '£' },
];

const adminItems = [
  { href: '/team', label: 'Team', icon: '🏢' },
];

export default function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  };

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  const initials = user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);

  return (
    <aside style={{
      width: '220px',
      minWidth: '220px',
      background: 'var(--sidebar)',
      borderRight: '1px solid var(--border)',
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      position: 'sticky',
      top: 0,
    }}>
      {/* Logo */}
      <div style={{
        padding: '20px 16px',
        borderBottom: '1px solid var(--border)',
      }}>
        <div style={{ fontSize: '1.1rem', fontWeight: '700', color: 'var(--text)' }}>
          ⚡ EnergyFlow CRM
        </div>
        <div style={{ fontSize: '0.7rem', color: 'var(--muted)', marginTop: '2px' }}>
          Energy Consulting
        </div>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '12px 8px', overflowY: 'auto' }}>
        {navItems.map(item => (
          <Link
            key={item.href}
            href={item.href}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              padding: '8px 10px',
              borderRadius: '6px',
              textDecoration: 'none',
              marginBottom: '2px',
              fontSize: '0.875rem',
              fontWeight: isActive(item.href) ? '600' : '400',
              color: isActive(item.href) ? 'var(--primary)' : 'var(--text)',
              background: isActive(item.href) ? 'rgba(47,129,247,0.12)' : 'transparent',
              transition: 'all 0.15s',
            }}
          >
            <span style={{ fontSize: '1rem', width: '20px', textAlign: 'center' }}>{item.icon}</span>
            {item.label}
          </Link>
        ))}

        {(user.role === 'admin' || user.role === 'manager') && (
          <>
            <div style={{
              padding: '12px 10px 6px',
              fontSize: '0.65rem',
              color: 'var(--muted)',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
            }}>
              Admin
            </div>
            {adminItems.map(item => (
              <Link
                key={item.href}
                href={item.href}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '8px 10px',
                  borderRadius: '6px',
                  textDecoration: 'none',
                  marginBottom: '2px',
                  fontSize: '0.875rem',
                  fontWeight: isActive(item.href) ? '600' : '400',
                  color: isActive(item.href) ? 'var(--primary)' : 'var(--text)',
                  background: isActive(item.href) ? 'rgba(47,129,247,0.12)' : 'transparent',
                  transition: 'all 0.15s',
                }}
              >
                <span style={{ fontSize: '1rem', width: '20px', textAlign: 'center' }}>{item.icon}</span>
                {item.label}
              </Link>
            ))}
          </>
        )}
      </nav>

      {/* User */}
      <div style={{
        padding: '12px 16px',
        borderTop: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
      }}>
        <div style={{
          width: '32px',
          height: '32px',
          borderRadius: '50%',
          background: 'var(--primary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '0.75rem',
          fontWeight: '700',
          color: '#fff',
          flexShrink: 0,
        }}>
          {initials}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {user.name}
          </div>
          <div style={{ fontSize: '0.7rem', color: 'var(--muted)', textTransform: 'capitalize' }}>
            {user.role}
          </div>
        </div>
        <button
          onClick={handleLogout}
          disabled={loggingOut}
          title="Logout"
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--muted)',
            cursor: 'pointer',
            padding: '4px',
            fontSize: '1rem',
            flexShrink: 0,
          }}
        >
          ⎋
        </button>
      </div>
    </aside>
  );
}
