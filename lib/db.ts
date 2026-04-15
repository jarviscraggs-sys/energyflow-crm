import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'data', 'crm.db');

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!_db) {
    const dataDir = path.dirname(DB_PATH);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    _db = new Database(DB_PATH);
    _db.pragma('journal_mode = WAL');
    _db.pragma('foreign_keys = ON');
  }
  return _db;
}

export type UserRole = 'admin' | 'manager' | 'consultant';

export interface User {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  commission_rate: number;
  is_active: number;
  created_at: string;
}

export interface Client {
  id: number;
  company_name: string;
  contact_name: string;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  industry: string | null;
  annual_spend: number;
  current_supplier: string | null;
  contract_end_date: string | null;
  status: 'lead' | 'contacted' | 'proposal' | 'negotiation' | 'won' | 'lost' | 'renewal_due';
  assigned_to: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  assigned_name?: string;
}

export interface Contract {
  id: number;
  client_id: number;
  supplier: string;
  contract_value: number;
  start_date: string | null;
  end_date: string | null;
  commission_rate: number;
  commission_amount: number;
  status: 'pending' | 'active' | 'expired' | 'cancelled';
  payment_terms: string; // JSON: { type, months?, quarters? }
  created_at: string;
  // Joined
  company_name?: string;
  assigned_name?: string;
}

export interface Activity {
  id: number;
  client_id: number;
  user_id: number;
  type: 'call' | 'email' | 'meeting' | 'note' | 'quote_sent' | 'contract_signed';
  description: string;
  created_at: string;
  // Joined
  user_name?: string;
  company_name?: string;
}

export interface Reminder {
  id: number;
  client_id: number | null;
  user_id: number;
  message: string;
  due_date: string;
  is_done: number;
  created_at: string;
  // Joined
  company_name?: string;
}
