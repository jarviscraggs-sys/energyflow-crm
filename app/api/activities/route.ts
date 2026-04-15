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
    SELECT a.*, u.name as user_name, cl.company_name
    FROM activities a
    JOIN users u ON u.id = a.user_id
    JOIN clients cl ON cl.id = a.client_id
  `;
  const params: (string | number)[] = [];

  if (clientId) {
    query += ' WHERE a.client_id = ?';
    params.push(clientId);
  }

  query += ' ORDER BY a.created_at DESC LIMIT 50';

  const activities = db.prepare(query).all(...params);
  return NextResponse.json({ activities });
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const body = await req.json();

  const result = db.prepare(`
    INSERT INTO activities (client_id, user_id, type, description)
    VALUES (?, ?, ?, ?)
  `).run(body.client_id, session.userId, body.type, body.description);

  // Update client updated_at
  db.prepare("UPDATE clients SET updated_at = datetime('now') WHERE id = ?").run(body.client_id);

  return NextResponse.json({ id: result.lastInsertRowid });
}
