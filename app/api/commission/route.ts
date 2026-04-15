import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

type ContractRow = {
  id: number;
  commission_amount: number;
  commission_rate: number;
  contract_value: number;
  status: string;
  start_date: string | null;
  end_date: string | null;
  supplier: string;
  company_name: string;
  client_id: number;
  consultant_name: string | null;
  consultant_id: number | null;
};

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const q = Math.floor(today.getMonth() / 3);

  const startOfMonth = `${y}-${m}-01`;
  const startOfQuarter = `${y}-${String(q * 3 + 1).padStart(2, '0')}-01`;
  const startOfYear = `${y}-01-01`;

  const isAdmin = session.role === 'admin' || session.role === 'manager';

  const baseQuery = `
    SELECT 
      c.id, c.commission_amount, c.commission_rate, c.contract_value, c.status,
      c.start_date, c.end_date, c.supplier,
      cl.company_name, cl.id as client_id,
      u.name as consultant_name, u.id as consultant_id
    FROM contracts c
    JOIN clients cl ON cl.id = c.client_id
    LEFT JOIN users u ON u.id = cl.assigned_to
    WHERE c.status IN ('active','expired')
  `;

  // Use parameterised binding — no string interpolation of session data
  const contracts: ContractRow[] = isAdmin
    ? (db.prepare(baseQuery + ' ORDER BY c.start_date DESC').all() as ContractRow[])
    : (db.prepare(baseQuery + ' AND cl.assigned_to = ? ORDER BY c.start_date DESC').all(session.userId) as ContractRow[]);

  // Filter by date
  const inRange = (start: string | null, from: string) => start && start >= from;
  const thisMonth = contracts.filter(c => inRange(c.start_date, startOfMonth));
  const thisQuarter = contracts.filter(c => inRange(c.start_date, startOfQuarter));
  const thisYear = contracts.filter(c => inRange(c.start_date, startOfYear));

  const sum = (arr: ContractRow[]) => arr.reduce((s, c) => s + c.commission_amount, 0);

  // All consultants breakdown (admin only)
  let consultantBreakdown = null;
  if (isAdmin) {
    consultantBreakdown = db.prepare(`
      SELECT u.id, u.name, u.commission_rate,
             COALESCE(SUM(c.commission_amount), 0) as total_commission,
             COALESCE(SUM(c.contract_value), 0) as total_value,
             COUNT(c.id) as contract_count
      FROM users u
      LEFT JOIN clients cl ON cl.assigned_to = u.id
      LEFT JOIN contracts c ON c.client_id = cl.id AND c.status IN ('active','expired')
      WHERE u.is_active = 1
      GROUP BY u.id
      ORDER BY total_commission DESC
    `).all();
  }

  return NextResponse.json({
    thisMonth: sum(thisMonth),
    thisQuarter: sum(thisQuarter),
    thisYear: sum(thisYear),
    contracts,
    consultantBreakdown,
  });
}

export async function PUT(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const db = getDb();
  const body = await req.json();

  db.prepare('UPDATE users SET commission_rate = ? WHERE id = ?').run(body.commission_rate, body.user_id);
  return NextResponse.json({ ok: true });
}
