import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const db = getDb();

  const client = db.prepare(`
    SELECT cl.*, u.name as assigned_name
    FROM clients cl
    LEFT JOIN users u ON u.id = cl.assigned_to
    WHERE cl.id = ?
  `).get(id);

  if (!client) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const contracts = db.prepare('SELECT * FROM contracts WHERE client_id = ? ORDER BY created_at DESC').all(id);
  const activities = db.prepare(`
    SELECT a.*, u.name as user_name FROM activities a
    JOIN users u ON u.id = a.user_id
    WHERE a.client_id = ? ORDER BY a.created_at DESC
  `).all(id);
  const reminders = db.prepare(`
    SELECT r.* FROM reminders r WHERE r.client_id = ? ORDER BY r.due_date ASC
  `).all(id);
  const users = db.prepare('SELECT id, name FROM users WHERE is_active = 1 ORDER BY name').all();

  return NextResponse.json({ client, contracts, activities, reminders, users });
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { id } = await params;
  const db = getDb();
  const body = await req.json();

  db.prepare(`
    UPDATE clients SET
      company_name = ?, contact_name = ?, contact_email = ?, contact_phone = ?,
      address = ?, industry = ?, annual_spend = ?, current_supplier = ?,
      contract_end_date = ?, status = ?, assigned_to = ?, notes = ?,
      updated_at = datetime('now')
    WHERE id = ?
  `).run(
    body.company_name, body.contact_name, body.contact_email || null,
    body.contact_phone || null, body.address || null, body.industry || null,
    body.annual_spend || 0, body.current_supplier || null,
    body.contract_end_date || null, body.status,
    body.assigned_to || session.userId, body.notes || null, id
  );

  return NextResponse.json({ ok: true });
}
