import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { createSession, getSessionCookieOptions } from '@/lib/auth';
import bcrypt from 'bcryptjs';

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password required' }, { status: 400 });
    }

    const db = getDb();
    const user = db.prepare('SELECT * FROM users WHERE email = ? AND is_active = 1').get(email) as {
      id: number; name: string; email: string; password_hash: string;
      role: 'admin' | 'manager' | 'consultant'; commission_rate: number; is_active: number; created_at: string;
    } | undefined;

    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const token = await createSession({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      commissionRate: user.commission_rate,
    });

    const opts = getSessionCookieOptions();
    const res = NextResponse.json({ ok: true });
    res.cookies.set(opts.name, token, {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      maxAge: opts.maxAge,
      path: '/',
    });
    return res;
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
