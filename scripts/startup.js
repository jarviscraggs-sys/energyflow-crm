#!/usr/bin/env node
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'data', 'crm.db');

// Ensure data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ─── Schema ───────────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'consultant' CHECK(role IN ('admin','manager','consultant')),
    commission_rate REAL NOT NULL DEFAULT 5.0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_name TEXT NOT NULL,
    contact_name TEXT NOT NULL,
    contact_email TEXT,
    contact_phone TEXT,
    address TEXT,
    industry TEXT,
    annual_spend REAL DEFAULT 0,
    current_supplier TEXT,
    contract_end_date TEXT,
    status TEXT NOT NULL DEFAULT 'lead' CHECK(status IN ('lead','contacted','proposal','negotiation','won','lost','renewal_due')),
    assigned_to INTEGER REFERENCES users(id),
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS contracts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL REFERENCES clients(id),
    supplier TEXT NOT NULL,
    contract_value REAL NOT NULL DEFAULT 0,
    start_date TEXT,
    end_date TEXT,
    commission_rate REAL NOT NULL DEFAULT 5.0,
    commission_amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','expired','cancelled')),
    payment_terms TEXT DEFAULT '{"type":"80_20_eoc"}',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL REFERENCES clients(id),
    user_id INTEGER NOT NULL REFERENCES users(id),
    type TEXT NOT NULL CHECK(type IN ('call','email','meeting','note','quote_sent','contract_signed')),
    description TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS reminders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER REFERENCES clients(id),
    user_id INTEGER NOT NULL REFERENCES users(id),
    message TEXT NOT NULL,
    due_date TEXT NOT NULL,
    is_done INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// ─── Seed ─────────────────────────────────────────────────────────────────────
const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
if (userCount > 0) {
  console.log('✅ Database already seeded. Skipping.');
  db.close();
  process.exit(0);
}

console.log('🌱 Seeding database...');

const hash = (pw) => bcrypt.hashSync(pw, 10);

const insertUser = db.prepare(`
  INSERT INTO users (name, email, password_hash, role, commission_rate) VALUES (?, ?, ?, ?, ?)
`);

const adminId = insertUser.run('Sarah Mitchell', 'admin@energyflow.com', hash('demo123'), 'admin', 8.0).lastInsertRowid;
const managerId = insertUser.run('James Thompson', 'manager@energyflow.com', hash('demo123'), 'manager', 6.0).lastInsertRowid;
const consultantId = insertUser.run('Emma Clarke', 'consultant@energyflow.com', hash('demo123'), 'consultant', 5.0).lastInsertRowid;
const consultant2Id = insertUser.run('Tom Harris', 'tom@energyflow.com', hash('demo123'), 'consultant', 5.0).lastInsertRowid;

const today = new Date();
const daysFromNow = (n) => {
  const d = new Date(today);
  d.setDate(d.getDate() + n);
  return d.toISOString().split('T')[0];
};
const daysAgo = (n) => daysFromNow(-n);

const insertClient = db.prepare(`
  INSERT INTO clients (company_name, contact_name, contact_email, contact_phone, address, industry, annual_spend, current_supplier, contract_end_date, status, assigned_to, notes)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const clients = [
  ['Northgate Manufacturing Ltd', 'Robert Chen', 'r.chen@northgate.co.uk', '0191 555 0101', 'Newcastle upon Tyne', 'Manufacturing', 485000, 'British Gas', daysFromNow(22), 'renewal_due', consultantId, 'Large account — renewal priority. Been with BG for 3 years.'],
  ['Tyne Valley Hotels', 'Patricia Walsh', 'p.walsh@tynevalley.co.uk', '0191 555 0202', 'Gateshead', 'Hospitality', 210000, 'EON', daysFromNow(45), 'negotiation', managerId, 'Multi-site. Negotiating 2-year deal with Octopus.'],
  ['Wearside Logistics', 'David Park', 'd.park@wearside.co.uk', '0191 555 0303', 'Sunderland', 'Logistics', 145000, 'EDF', daysFromNow(67), 'proposal', consultantId, 'Sent proposal on 10th. Awaiting decision.'],
  ['Durham Tech Solutions', 'Amanda Foster', 'a.foster@durhamtech.co.uk', '0191 555 0404', 'Durham', 'Technology', 95000, 'Shell Energy', daysFromNow(88), 'contacted', consultant2Id, 'Initial call done. Interested in green tariff.'],
  ['Teesside Steel Works', 'Michael Brown', 'm.brown@teessidesteel.co.uk', '01642 555 0505', 'Middlesbrough', 'Manufacturing', 380000, 'British Gas', daysAgo(30), 'won', managerId, 'Signed 3-year deal with EON. Great result.'],
  ['Sunderland City FC', 'Claire Johnson', 'c.johnson@safc.co.uk', '0191 555 0606', 'Sunderland', 'Sports & Leisure', 320000, 'Octopus', daysFromNow(120), 'won', consultantId, 'Stadium + training ground. Renewable only.'],
  ['Northeast NHS Trust', 'Dr. James Lee', 'j.lee@nenhst.nhs.uk', '0191 555 0707', 'Newcastle', 'Healthcare', 500000, 'EDF', daysFromNow(180), 'negotiation', adminId, 'Massive account. Multi-year preferred.'],
  ['Hartlepool Port Authority', 'Sandra Mills', 's.mills@hartlepoolport.co.uk', '01429 555 0808', 'Hartlepool', 'Transport', 275000, 'Shell Energy', daysFromNow(15), 'renewal_due', consultant2Id, 'Renewal coming up fast — 15 days!'],
  ['Bishop Auckland College', 'Kevin Roberts', 'k.roberts@bacollege.ac.uk', '01388 555 0909', 'Bishop Auckland', 'Education', 88000, 'British Gas', null, 'lead', consultantId, 'Referral from Northgate. Not yet contacted.'],
  ['Gateshead Council', 'Rachel Thompson', 'r.thompson@gateshead.gov.uk', '0191 555 1010', 'Gateshead', 'Public Sector', 450000, 'EON', daysFromNow(200), 'proposal', managerId, 'Long procurement process. Proposal submitted.'],
  ['Quayside Restaurants Group', 'Luigi Ferrari', 'l.ferrari@quayside.co.uk', '0191 555 1111', 'Newcastle', 'Hospitality', 65000, 'Shell Energy', null, 'lead', consultant2Id, 'Cold outreach. Has 6 restaurant sites.'],
  ['Consett Steel Components', 'Brian White', 'b.white@consett.co.uk', '01207 555 1212', 'Consett', 'Manufacturing', 195000, 'British Gas', daysAgo(60), 'lost', consultantId, 'Lost to direct deal with BG. Price match failed.'],
  ['Washington Retail Park', 'Fiona Black', 'f.black@washingtonrp.co.uk', '0191 555 1313', 'Washington', 'Retail', 155000, 'EDF', daysFromNow(55), 'contacted', consultant2Id, 'Interested. Meeting booked for next week.'],
  ['Seaham Pharmaceuticals', 'Dr. Priya Sharma', 'p.sharma@seahampharma.co.uk', '0191 555 1414', 'Seaham', 'Pharmaceutical', 310000, 'Octopus', daysFromNow(75), 'negotiation', managerId, 'High-value. Clean energy mandate from board.'],
  ['Tynemouth Leisure Centre', 'Gary Newton', 'g.newton@tynemouthlc.co.uk', '0191 555 1515', 'Tynemouth', 'Leisure', 78000, 'EON', daysFromNow(30), 'renewal_due', consultantId, 'Small account but loyal. Wants fixed rate.'],
];

const clientIds = clients.map(c => insertClient.run(...c).lastInsertRowid);

// Ensure payment_terms column exists (idempotent for existing DBs)
try {
  db.exec(`ALTER TABLE contracts ADD COLUMN payment_terms TEXT DEFAULT '{"type":"80_20_eoc"}'`);
} catch (e) { /* column already exists */ }

const insertContract = db.prepare(`
  INSERT INTO contracts (client_id, supplier, contract_value, start_date, end_date, commission_rate, commission_amount, status, payment_terms)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

// Contract 1: 80/20 EOC
insertContract.run(clientIds[4], 'EON', 380000, daysAgo(30), daysFromNow(1065), 6.0, 22800, 'active', JSON.stringify({type:'80_20_eoc'}));
// Contract 2: 40/40/20
insertContract.run(clientIds[5], 'Octopus', 320000, daysAgo(120), daysFromNow(120), 5.0, 16000, 'active', JSON.stringify({type:'40_40_20'}));
// Contract 3: Monthly residual over 12 months
insertContract.run(clientIds[6], 'EDF', 500000, daysAgo(60), daysFromNow(180), 8.0, 40000, 'active', JSON.stringify({type:'monthly_residual',months:12}));
// Contract 4: Quarterly residual over 4 quarters
insertContract.run(clientIds[1], 'Octopus', 210000, daysAgo(365), daysFromNow(45), 6.0, 12600, 'active', JSON.stringify({type:'quarterly_residual',quarters:4}));
// Contract 5: 20/60/20
insertContract.run(clientIds[11], 'British Gas', 195000, daysAgo(400), daysAgo(60), 5.0, 9750, 'expired', JSON.stringify({type:'20_60_20'}));

const insertActivity = db.prepare(`
  INSERT INTO activities (client_id, user_id, type, description, created_at)
  VALUES (?, ?, ?, ?, ?)
`);

const activities = [
  [clientIds[0], consultantId, 'call', 'Spoke with Robert re: renewal. Keen to switch to Octopus. Will send comparison.', daysAgo(2)],
  [clientIds[0], consultantId, 'email', 'Sent renewal comparison: BG vs Octopus vs EON. Octopus 12% cheaper.', daysAgo(1)],
  [clientIds[1], managerId, 'meeting', 'Site visit to Tyne Valley Hotels. Met Patricia and finance team. Good progress.', daysAgo(5)],
  [clientIds[1], managerId, 'quote_sent', 'Sent formal quote for 2-year Octopus deal. £210k/yr estimated saving of £28k.', daysAgo(3)],
  [clientIds[2], consultantId, 'email', 'Proposal sent to David Park. Covering EDF renewal vs Shell Energy switch.', daysAgo(7)],
  [clientIds[2], consultantId, 'call', 'Follow-up call. David reviewing internally. Decision expected this week.', daysAgo(2)],
  [clientIds[3], consultant2Id, 'call', 'Cold call to Amanda at Durham Tech. Receptive. Interested in green tariffs.', daysAgo(10)],
  [clientIds[3], consultant2Id, 'email', 'Sent intro email with green tariff options from Octopus and EDF.', daysAgo(8)],
  [clientIds[4], managerId, 'contract_signed', 'Contract signed! 3-year deal with EON. £380k annual. Commission £22,800.', daysAgo(30)],
  [clientIds[5], consultantId, 'contract_signed', 'SAFC signed with Octopus. 100% renewable. 1-year deal worth £320k.', daysAgo(120)],
  [clientIds[6], adminId, 'meeting', 'Met with Dr. Lee and NHS procurement team. Positive. Multi-year preferred.', daysAgo(14)],
  [clientIds[6], adminId, 'note', 'NHS board voted to prioritise renewable energy suppliers. Huge opportunity.', daysAgo(7)],
  [clientIds[7], consultant2Id, 'call', 'Urgent call with Sandra re: port renewal in 15 days. Working on options.', daysAgo(1)],
  [clientIds[7], consultant2Id, 'email', 'Sent 3 competitive quotes. Port leaning towards Shell Energy renewal.', daysAgo(0)],
  [clientIds[9], managerId, 'email', 'Formal proposal submitted to Gateshead Council procurement. 60-day review.', daysAgo(20)],
  [clientIds[10], consultant2Id, 'call', 'Initial cold call to Luigi Ferrari. Interested in multi-site deal.', daysAgo(3)],
  [clientIds[12], consultant2Id, 'call', 'Call with Fiona at Washington RP. Switching away from EDF. Meeting next week.', daysAgo(5)],
  [clientIds[13], managerId, 'meeting', 'Met Priya Sharma at Seaham Pharma. Board mandated 100% renewable by 2026.', daysAgo(8)],
  [clientIds[13], managerId, 'quote_sent', 'Sent renewable portfolio quote. Comparing Octopus vs EDF Green.', daysAgo(4)],
  [clientIds[14], consultantId, 'call', 'Called Gary at Tynemouth LC. Fixed rate renewal preferred. Getting quotes.', daysAgo(1)],
];

for (const a of activities) {
  insertActivity.run(...a);
}

const insertReminder = db.prepare(`
  INSERT INTO reminders (client_id, user_id, message, due_date, is_done)
  VALUES (?, ?, ?, ?, ?)
`);

insertReminder.run(clientIds[0], consultantId, 'Call Robert Chen re: Northgate renewal — decision needed!', daysFromNow(0), 0);
insertReminder.run(clientIds[7], consultant2Id, 'Hartlepool Port renewal in 15 days — chase decision', daysFromNow(0), 0);
insertReminder.run(clientIds[6], adminId, 'Follow up with NHS procurement team', daysFromNow(1), 0);
insertReminder.run(clientIds[1], managerId, 'Tyne Valley Hotels — chase quote response', daysFromNow(0), 0);
insertReminder.run(clientIds[14], consultantId, 'Tynemouth LC — renewal in 30 days, get quotes', daysFromNow(2), 0);

console.log('✅ Database seeded successfully!');
console.log(`   Users: 4 | Clients: ${clients.length} | Contracts: 5 | Activities: ${activities.length}`);
db.close();
