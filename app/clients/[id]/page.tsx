import AppShell from '@/components/AppShell';
import ClientDetailClient from './ClientDetailClient';

export default async function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AppShell>
      <ClientDetailClient clientId={id} />
    </AppShell>
  );
}
