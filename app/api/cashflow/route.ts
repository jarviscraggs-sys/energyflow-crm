import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

interface PaymentTerms {
  type: '80_20_eoc' | '40_40_20' | '20_60_20' | 'monthly_residual' | 'quarterly_residual';
  months?: number;
  quarters?: number;
}

interface ContractRow {
  id: number;
  client_id: number;
  company_name: string;
  supplier: string;
  contract_value: number;
  commission_amount: number;
  start_date: string | null;
  end_date: string | null;
  status: 'pending' | 'active' | 'expired' | 'cancelled';
  payment_terms: string;
  assigned_to: number | null;
  assigned_name: string | null;
}

export interface MonthData {
  month: string;       // "2026-04"
  label: string;       // "Apr 2026"
  confirmed: number;   // from active contracts
  projected: number;   // from pending contracts
  contracts: { id: number; company: string; amount: number; status: string }[];
}

function toYearMonth(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(ym: string): string {
  const [year, month] = ym.split('-').map(Number);
  const d = new Date(year, month - 1, 1);
  return d.toLocaleString('en-GB', { month: 'short', year: 'numeric' });
}

function addMonths(base: Date, n: number): Date {
  const d = new Date(base);
  d.setMonth(d.getMonth() + n);
  return d;
}

function midpointDate(start: Date, end: Date): Date {
  return new Date((start.getTime() + end.getTime()) / 2);
}

/**
 * Returns a map of yearMonth → amount for a given contract's payment terms.
 * All values are commission_amount based.
 */
function calcPayments(
  contract: ContractRow,
  terms: PaymentTerms,
  windowMonths: string[]
): Map<string, number> {
  const result = new Map<string, number>();
  const value = contract.commission_amount;

  const startDate = contract.start_date ? new Date(contract.start_date) : new Date();
  const endDate = contract.end_date ? new Date(contract.end_date) : addMonths(startDate, 12);

  const addToMonth = (date: Date, amount: number) => {
    const ym = toYearMonth(date);
    if (windowMonths.includes(ym)) {
      result.set(ym, (result.get(ym) ?? 0) + amount);
    }
  };

  switch (terms.type) {
    case '80_20_eoc': {
      // 80% on signing (start_date), 20% at end
      addToMonth(startDate, value * 0.8);
      addToMonth(endDate, value * 0.2);
      break;
    }
    case '40_40_20': {
      // 40% on signing, 40% at midpoint, 20% at end
      addToMonth(startDate, value * 0.4);
      addToMonth(midpointDate(startDate, endDate), value * 0.4);
      addToMonth(endDate, value * 0.2);
      break;
    }
    case '20_60_20': {
      // 20% on signing, 60% at midpoint, 20% at end
      addToMonth(startDate, value * 0.2);
      addToMonth(midpointDate(startDate, endDate), value * 0.6);
      addToMonth(endDate, value * 0.2);
      break;
    }
    case 'monthly_residual': {
      const months = terms.months ?? 12;
      const monthly = value / months;
      for (let i = 0; i < months; i++) {
        addToMonth(addMonths(startDate, i), monthly);
      }
      break;
    }
    case 'quarterly_residual': {
      const quarters = terms.quarters ?? 4;
      const quarterly = value / quarters;
      for (let i = 0; i < quarters; i++) {
        addToMonth(addMonths(startDate, i * 3), quarterly);
      }
      break;
    }
  }

  return result;
}

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: 'Unauthorised' }, { status: 401 });
  }

  const url = new URL(req.url);
  const consultantFilter = url.searchParams.get('consultant');

  const db = getDb();

  // Ensure payment_terms column exists
  try {
    db.exec(`ALTER TABLE contracts ADD COLUMN payment_terms TEXT DEFAULT '{"type":"80_20_eoc"}'`);
  } catch {
    // Column already exists — ignore
  }

  // Build 12-month window
  const now = new Date();
  const windowStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const windowMonths: string[] = [];
  for (let i = 0; i < 12; i++) {
    windowMonths.push(toYearMonth(addMonths(windowStart, i)));
  }

  // Fetch contracts (active + pending)
  let query = `
    SELECT
      c.id, c.client_id, c.supplier, c.contract_value,
      c.commission_amount, c.start_date, c.end_date, c.status,
      c.payment_terms,
      cl.company_name,
      cl.assigned_to,
      u.name as assigned_name
    FROM contracts c
    JOIN clients cl ON c.client_id = cl.id
    LEFT JOIN users u ON cl.assigned_to = u.id
    WHERE c.status IN ('active', 'pending')
  `;
  const params: (string | number)[] = [];

  if (consultantFilter && (session.role === 'admin' || session.role === 'manager')) {
    query += ` AND cl.assigned_to = ?`;
    params.push(Number(consultantFilter));
  } else if (session.role === 'consultant') {
    // Consultants only see their own
    query += ` AND u.email = ?`;
    params.push(session.email);
  }

  const contracts = db.prepare(query).all(...params) as ContractRow[];

  // Get "at risk" contracts (negotiation stage, not yet signed)
  let atRiskQuery = `
    SELECT cl.id, cl.company_name, cl.annual_spend, cl.assigned_to,
           u.name as assigned_name, cl.status as pipeline_status
    FROM clients cl
    LEFT JOIN users u ON cl.assigned_to = u.id
    WHERE cl.status = 'negotiation'
  `;
  const atRiskParams: (string | number)[] = [];

  if (session.role === 'consultant') {
    atRiskQuery += ` AND u.email = ?`;
    atRiskParams.push(session.email);
  } else if (consultantFilter && (session.role === 'admin' || session.role === 'manager')) {
    atRiskQuery += ` AND cl.assigned_to = ?`;
    atRiskParams.push(Number(consultantFilter));
  }

  const atRisk = db.prepare(atRiskQuery).all(...atRiskParams) as {
    id: number;
    company_name: string;
    annual_spend: number;
    assigned_name: string | null;
    pipeline_status: string;
  }[];

  // Build month map
  const monthMap = new Map<string, MonthData>();
  for (const ym of windowMonths) {
    monthMap.set(ym, {
      month: ym,
      label: monthLabel(ym),
      confirmed: 0,
      projected: 0,
      contracts: [],
    });
  }

  for (const contract of contracts) {
    let terms: PaymentTerms;
    try {
      terms = JSON.parse(contract.payment_terms || '{"type":"80_20_eoc"}');
    } catch {
      terms = { type: '80_20_eoc' };
    }

    const payments = calcPayments(contract, terms, windowMonths);

    for (const [ym, amount] of payments) {
      const monthData = monthMap.get(ym);
      if (!monthData) continue;

      if (contract.status === 'active') {
        monthData.confirmed += amount;
      } else {
        monthData.projected += amount;
      }

      monthData.contracts.push({
        id: contract.id,
        company: contract.company_name,
        amount: Math.round(amount * 100) / 100,
        status: contract.status,
      });
    }
  }

  // Also get all consultants for admin filter UI
  let consultants: { id: number; name: string }[] = [];
  if (session.role === 'admin' || session.role === 'manager') {
    consultants = db
      .prepare(`SELECT id, name FROM users WHERE is_active = 1 ORDER BY name`)
      .all() as { id: number; name: string }[];
  }

  const months = windowMonths.map(ym => {
    const d = monthMap.get(ym)!;
    return {
      ...d,
      confirmed: Math.round(d.confirmed * 100) / 100,
      projected: Math.round(d.projected * 100) / 100,
    };
  });

  const totalConfirmed = months.reduce((s, m) => s + m.confirmed, 0);
  const totalProjected = months.reduce((s, m) => s + m.projected, 0);

  return NextResponse.json({
    months,
    totalConfirmed: Math.round(totalConfirmed * 100) / 100,
    totalProjected: Math.round(totalProjected * 100) / 100,
    atRisk,
    consultants,
    userRole: session.role,
  });
}
