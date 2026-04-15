import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const today = new Date().toISOString().split('T')[0];
  const in90 = new Date(Date.now() + 90 * 86400000).toISOString().split('T')[0];

  const clients = db.prepare(`
    SELECT cl.*, u.name as assigned_name,
           CAST((julianday(cl.contract_end_date) - julianday('now')) AS INTEGER) as days_remaining
    FROM clients cl
    LEFT JOIN users u ON u.id = cl.assigned_to
    WHERE cl.contract_end_date BETWEEN ? AND ?
    ORDER BY cl.contract_end_date ASC
  `).all(today, in90) as {
    id: number; company_name: string; contact_name: string; contact_email: string | null;
    current_supplier: string | null; annual_spend: number; contract_end_date: string;
    status: string; assigned_name: string | null; days_remaining: number;
  }[];

  return NextResponse.json({ clients });
}

export async function PUT(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const { clientId } = await req.json();

  db.prepare(`
    UPDATE clients SET status = 'renewal_due', updated_at = datetime('now') WHERE id = ?
  `).run(clientId);

  db.prepare(`
    INSERT INTO activities (client_id, user_id, type, description)
    VALUES (?, ?, 'note', 'Renewal process started')
  `).run(clientId, session.userId);

  return NextResponse.json({ ok: true });
}
