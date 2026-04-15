import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';
import bcrypt from 'bcryptjs';

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || (session.role !== 'admin' && session.role !== 'manager')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const db = getDb();

  const team = db.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.commission_rate, u.is_active, u.created_at,
           COUNT(DISTINCT cl.id) as client_count,
           COALESCE(SUM(CASE WHEN cl.status NOT IN ('won','lost') THEN cl.annual_spend ELSE 0 END), 0) as pipeline_value,
           COALESCE(SUM(c.commission_amount), 0) as total_commission
    FROM users u
    LEFT JOIN clients cl ON cl.assigned_to = u.id
    LEFT JOIN contracts c ON c.client_id = cl.id AND c.status IN ('active','expired')
    GROUP BY u.id
    ORDER BY u.name
  `).all() as {
    id: number; name: string; email: string; role: string; commission_rate: number;
    is_active: number; created_at: string; client_count: number;
    pipeline_value: number; total_commission: number;
  }[];

  return NextResponse.json({ team });
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const db = getDb();
  const body = await req.json();

  // Toggle active
  if (body.action === 'toggle' && body.userId) {
    const user = db.prepare('SELECT is_active FROM users WHERE id = ?').get(body.userId) as { is_active: number } | undefined;
    if (user) {
      db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(user.is_active ? 0 : 1, body.userId);
    }
    return NextResponse.json({ ok: true });
  }

  // Update commission rate
  if (body.action === 'commission' && body.userId) {
    db.prepare('UPDATE users SET commission_rate = ? WHERE id = ?').run(body.commission_rate, body.userId);
    return NextResponse.json({ ok: true });
  }

  // Add new user
  if (!body.email || !body.name || !body.password) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(body.email);
  if (existing) return NextResponse.json({ error: 'Email already exists' }, { status: 409 });

  const result = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, commission_rate)
    VALUES (?, ?, ?, ?, ?)
  `).run(body.name, body.email, bcrypt.hashSync(body.password, 10), body.role || 'consultant', body.commission_rate || 5.0);

  return NextResponse.json({ id: result.lastInsertRowid });
}
