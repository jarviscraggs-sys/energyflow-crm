import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const { searchParams } = new URL(req.url);
  const clientId = searchParams.get('clientId');

  let query = `
    SELECT r.*, cl.company_name FROM reminders r
    LEFT JOIN clients cl ON cl.id = r.client_id
    WHERE r.user_id = ?
  `;
  const params: (string | number)[] = [session.userId];

  if (clientId) {
    query += ' AND r.client_id = ?';
    params.push(clientId);
  }

  query += ' ORDER BY r.due_date ASC';

  const reminders = db.prepare(query).all(...params);
  return NextResponse.json({ reminders });
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const body = await req.json();

  // Handle marking done
  if (body.action === 'done' && body.id) {
    db.prepare('UPDATE reminders SET is_done = 1 WHERE id = ?').run(body.id);
    return NextResponse.json({ ok: true });
  }

  const result = db.prepare(`
    INSERT INTO reminders (client_id, user_id, message, due_date)
    VALUES (?, ?, ?, ?)
  `).run(body.client_id || null, session.userId, body.message, body.due_date);

  return NextResponse.json({ id: result.lastInsertRowid });
}
