import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AdminModerationDashboard } from '@/components/admin/admin-moderation-dashboard';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, role, full_name')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || !profile || profile.role !== 'admin') {
    redirect('/');
  }

  return <AdminModerationDashboard adminName={profile.full_name} />;
}
