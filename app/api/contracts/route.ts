import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || '';
  const assignedTo = searchParams.get('assignedTo') || '';

  let query = `
    SELECT c.*, cl.company_name, u.name as assigned_name
    FROM contracts c
    JOIN clients cl ON cl.id = c.client_id
    LEFT JOIN users u ON u.id = cl.assigned_to
    WHERE 1=1
  `;
  const params: (string | number)[] = [];

  if (status) { query += ` AND c.status = ?`; params.push(status); }
  if (assignedTo) { query += ` AND cl.assigned_to = ?`; params.push(parseInt(assignedTo)); }

  query += ` ORDER BY c.created_at DESC`;

  const contracts = db.prepare(query).all(...params);
  const users = db.prepare('SELECT id, name FROM users WHERE is_active = 1 ORDER BY name').all();

  const total = (db.prepare(
    "SELECT COALESCE(SUM(commission_amount), 0) as t FROM contracts WHERE status IN ('active','pending')"
  ).get() as { t: number }).t;

  return NextResponse.json({ contracts, users, totalCommission: total });
}

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const body = await req.json();

  const commissionAmount = (body.contract_value || 0) * (body.commission_rate || 5) / 100;

  // Validate and sanitise payment_terms — never trust raw client JSON blindly
  let paymentTerms = '{"type":"80_20_eoc"}';
  if (body.payment_terms) {
    try {
      const parsed = JSON.parse(body.payment_terms);
      const validTypes = ['80_20_eoc', '40_40_20', '20_60_20', 'monthly_residual', 'quarterly_residual'];
      if (validTypes.includes(parsed.type)) {
        paymentTerms = JSON.stringify({
          type: parsed.type,
          ...(parsed.months  ? { months:   Math.max(1, Math.min(120, parseInt(parsed.months)))  } : {}),
          ...(parsed.quarters ? { quarters: Math.max(1, Math.min(40,  parseInt(parsed.quarters))) } : {}),
        });
      }
    } catch { /* fall back to default */ }
  }

  const result = db.prepare(`
    INSERT INTO contracts (client_id, supplier, contract_value, start_date, end_date, commission_rate, commission_amount, status, payment_terms)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    body.client_id, body.supplier, body.contract_value || 0,
    body.start_date || null, body.end_date || null,
    body.commission_rate || 5.0, commissionAmount,
    body.status || 'active', paymentTerms
  );

  // Update client status to 'won' when contract signed
  if (body.client_id) {
    db.prepare("UPDATE clients SET status = 'won', updated_at = datetime('now') WHERE id = ?").run(body.client_id);

    // Log activity
    db.prepare(`
      INSERT INTO activities (client_id, user_id, type, description)
      VALUES (?, ?, 'contract_signed', ?)
    `).run(body.client_id, session.userId, `Contract signed with ${body.supplier}. Value: £${(body.contract_value || 0).toLocaleString()}`);
  }

  return NextResponse.json({ id: result.lastInsertRowid });
}
