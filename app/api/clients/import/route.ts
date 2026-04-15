import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const text = await req.text();
  const lines = text.trim().split('\n');
  if (lines.length < 2) return NextResponse.json({ error: 'Empty CSV' }, { status: 400 });

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/[^a-z_]/g, '_'));
  const db = getDb();

  let imported = 0;
  const errors: string[] = [];

  const insert = db.prepare(`
    INSERT INTO clients (company_name, contact_name, contact_email, contact_phone, address, industry, annual_spend, current_supplier, contract_end_date, status, assigned_to, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    try {
      const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => { row[h] = values[idx] || ''; });

      if (!row.company_name && !row['company name']) {
        errors.push(`Row ${i + 1}: missing company name`);
        continue;
      }

      insert.run(
        row.company_name || row['company name'] || '',
        row.contact_name || row['contact name'] || '',
        row.contact_email || row['contact email'] || null,
        row.contact_phone || row['contact phone'] || null,
        row.address || null,
        row.industry || null,
        parseFloat(row.annual_spend || row['annual spend'] || '0') || 0,
        row.current_supplier || row['current supplier'] || null,
        row.contract_end_date || row['contract end date'] || null,
        row.status || 'lead',
        session.userId,
        row.notes || null
      );
      imported++;
    } catch (e) {
      errors.push(`Row ${i + 1}: ${e}`);
    }
  }

  return NextResponse.json({ imported, errors });
}
