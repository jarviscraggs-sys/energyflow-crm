import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const { searchParams } = new URL(req.url);
  const search = searchParams.get('search') || '';
  const status = searchParams.get('status') || '';
  const assignedTo = searchParams.get('assignedTo') || '';
  const supplier = searchParams.get('supplier') || '';

  let query = `
    SELECT cl.*, u.name as assigned_name
    FROM clients cl
    LEFT JOIN users u ON u.id = cl.assigned_to
    WHERE 1=1
  `;
  const params: (string | number)[] = [];

  if (search) {
    query += ` AND (cl.company_name LIKE ? OR cl.contact_name LIKE ? OR cl.contact_email LIKE ?)`;
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (status) {
    query += ` AND cl.status = ?`;
    params.push(status);
  }
  if (assignedTo) {
    query += ` AND cl.assigned_to = ?`;
    params.push(parseInt(assignedTo));
  }
  if (supplier) {
    query += ` AND cl.current_supplier LIKE ?`;
    params.push(`%${supplier}%`);
  }

  query += ` ORDER BY cl.updated_at DESC`;

  const clients = db.prepare(query).all(...params);
  const users = db.prepare('SELECT id, name FROM users WHERE is_active = 1 ORDER BY name').all();

  return NextResponse.json({ clients, users });
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const body = await req.json();

  const result = db.prepare(`
    INSERT INTO clients (company_name, contact_name, contact_email, contact_phone, address, industry, annual_spend, current_supplier, contract_end_date, status, assigned_to, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    body.company_name, body.contact_name, body.contact_email || null,
    body.contact_phone || null, body.address || null, body.industry || null,
    body.annual_spend || 0, body.current_supplier || null,
    body.contract_end_date || null, body.status || 'lead',
    body.assigned_to || session.userId, body.notes || null
  );

  return NextResponse.json({ id: result.lastInsertRowid });
}
