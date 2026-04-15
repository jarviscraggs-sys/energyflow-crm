import AppShell from '@/components/AppShell';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import DashboardClient from './DashboardClient';

export default async function HomePage() {
  const session = await getSession();
  if (!session) redirect('/login');

  return (
    <AppShell>
      <DashboardClient session={session} />
    </AppShell>
  );
}
