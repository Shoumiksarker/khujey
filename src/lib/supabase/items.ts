import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Marks a claimed item as `returned` in `public.items` after verifying
 * ownership via `supabase.auth.getUser()` and enforcing `status = 'claimed'`.
 */
export async function markItemAsReturned(
  supabase: SupabaseClient,
  itemId: string
): Promise<{ updated: boolean; error: string | null }> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { updated: false, error: 'Please log in to update this item.' };
  }

  // Verify ownership and current status before updating
  const { data: existingItem, error: selectError } = await supabase
    .from('items')
    .select('id, user_id, status')
    .eq('id', itemId)
    .maybeSingle();

  if (selectError) {
    return { updated: false, error: 'Unable to verify item ownership right now.' };
  }

  if (!existingItem || existingItem.user_id !== user.id) {
    return {
      updated: false,
      error: 'You can only mark your own reported items as returned.',
    };
  }

  if (existingItem.status === 'returned') {
    return {
      updated: false,
      error: 'This item has already been marked as returned.',
    };
  }

  if (existingItem.status !== 'claimed') {
    return {
      updated: false,
      error: 'Only claimed items can be marked as returned.',
    };
  }

  const { data: updatedRows, error: updateError } = await supabase
    .from('items')
    .update({ status: 'returned' })
    .eq('id', itemId)
    .eq('user_id', user.id)
    .eq('status', 'claimed')
    .select('id, status');

  if (updateError) {
    if (updateError.code === '42501') {
      return {
        updated: false,
        error: 'Permission denied by database RLS policy while updating item status.',
      };
    }
    return {
      updated: false,
      error: 'Could not mark item as returned right now. Please try again.',
    };
  }

  if (!updatedRows || updatedRows.length === 0) {
    return {
      updated: false,
      error: 'Item status could not be updated. It may have already changed.',
    };
  }

  return { updated: true, error: null };
}
