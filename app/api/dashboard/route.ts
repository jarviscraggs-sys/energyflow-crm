import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = getDb();
  const today = new Date().toISOString().split('T')[0];
  const startOfMonth = today.slice(0, 7) + '-01';
  const in90Days = new Date(Date.now() + 90 * 86400000).toISOString().split('T')[0];
  const in0Days = today;

  // Total clients
  const totalClients = (db.prepare('SELECT COUNT(*) as c FROM clients').get() as { c: number }).c;

  // Active pipeline (not won/lost)
  const activePipeline = (db.prepare(
    "SELECT COUNT(*) as c FROM clients WHERE status NOT IN ('won','lost')"
  ).get() as { c: number }).c;

  // This month revenue (contract value from active contracts)
  const monthRevenue = (db.prepare(
    "SELECT COALESCE(SUM(contract_value), 0) as total FROM contracts WHERE status = 'active' AND start_date >= ?"
  ).get(startOfMonth) as { total: number }).total;

  // Commission earned this month — parameterised to avoid SQL injection
  const commissionEarned: number = (session.role === 'admin' || session.role === 'manager')
    ? (db.prepare(
        "SELECT COALESCE(SUM(commission_amount), 0) as total FROM contracts WHERE status = 'active' AND start_date >= ?"
      ).get(startOfMonth) as { total: number }).total
    : (db.prepare(`
        SELECT COALESCE(SUM(c.commission_amount), 0) as total
        FROM contracts c
        JOIN clients cl ON cl.id = c.client_id
        WHERE c.status = 'active' AND c.start_date >= ? AND cl.assigned_to = ?
      `).get(startOfMonth, session.userId) as { total: number }).total;

  // Pipeline breakdown
  const pipelineBreakdown = db.prepare(
    'SELECT status, COUNT(*) as count FROM clients GROUP BY status'
  ).all() as { status: string; count: number }[];

  // Expiring contracts next 90 days
  const expiringContracts = db.prepare(`
    SELECT cl.company_name, cl.contact_name, cl.contract_end_date, cl.status, cl.current_supplier,
           u.name as assigned_name, cl.id
    FROM clients cl
    LEFT JOIN users u ON u.id = cl.assigned_to
    WHERE cl.contract_end_date BETWEEN ? AND ?
    ORDER BY cl.contract_end_date ASC
    LIMIT 10
  `).all(in0Days, in90Days) as {
    company_name: string; contact_name: string; contract_end_date: string;
    status: string; current_supplier: string | null; assigned_name: string | null; id: number;
  }[];

  // Recent activities
  const recentActivities = db.prepare(`
    SELECT a.*, u.name as user_name, cl.company_name
    FROM activities a
    JOIN users u ON u.id = a.user_id
    JOIN clients cl ON cl.id = a.client_id
    ORDER BY a.created_at DESC
    LIMIT 8
  `).all() as { id: number; type: string; description: string; user_name: string; company_name: string; created_at: string; client_id: number }[];

  // Today's reminders
  const reminders = db.prepare(`
    SELECT r.*, cl.company_name
    FROM reminders r
    LEFT JOIN clients cl ON cl.id = r.client_id
    WHERE r.user_id = ? AND r.is_done = 0 AND r.due_date <= ?
    ORDER BY r.due_date ASC
  `).all(session.userId, today) as { id: number; message: string; due_date: string; company_name: string | null; client_id: number | null }[];

  return NextResponse.json({
    totalClients,
    activePipeline,
    monthRevenue,
    commissionEarned,
    pipelineBreakdown,
    expiringContracts,
    recentActivities,
    reminders,
  });
}
