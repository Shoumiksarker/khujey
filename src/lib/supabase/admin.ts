import type { SupabaseClient } from '@supabase/supabase-js';
import { formatDisplayDate } from '@/lib/format';
import type {
  CategoryItemCountRow,
  ClaimStatisticsRow,
  DbCategory,
  DbItem,
  DbReport,
  Item,
  ItemDbStatus,
  ItemDetailsViewRow,
  ItemStatisticsRow,
  Profile,
  ReportStatus,
  ReportStatusCountRow,
} from '@/types';

export interface AdminStats {
  totalItems: number;
  lostItems: number;
  foundItems: number;
  claimedItems: number;
  returnedItems: number;
  itemsLast7Days: number;
  itemsLast30Days: number;
  totalClaims: number;
  pendingClaims: number;
  pendingReports: number;
  reviewedReports: number;
  resolvedReports: number;
  dismissedReports: number;
}

export type AdminCategoryCount = CategoryItemCountRow;

export type AdminCategoryOption = Pick<DbCategory, 'id' | 'name'>;

export type AdminProfileSummary = Pick<
  Profile,
  'id' | 'full_name' | 'email' | 'student_id' | 'department'
>;

export interface AdminModerationReport {
  id: string;
  itemId: string;
  reportedBy: string;
  reason: string;
  description: string | null;
  status: ReportStatus;
  createdAt: string;
  createdAtLabel: string;
  updatedAtLabel: string;
  reporter: AdminProfileSummary | null;
  item: Item | null;
}

export interface AdminItemEntry {
  item: Item;
  createdAtLabel: string;
  ownerName: string | null;
}

type CategoryJoin = Pick<DbCategory, 'name'> | Pick<DbCategory, 'name'>[] | null;
type ProfileJoin = AdminProfileSummary | AdminProfileSummary[] | null;

type JoinedItemFields = Pick<
  DbItem,
  | 'id'
  | 'user_id'
  | 'title'
  | 'description'
  | 'status'
  | 'location'
  | 'date_lost_found'
  | 'image_url'
  | 'category_id'
  | 'created_at'
> & {
  categories: CategoryJoin;
};

type AdminReportRow = Pick<
  DbReport,
  'id' | 'item_id' | 'reported_by' | 'reason' | 'description' | 'status' | 'created_at' | 'updated_at'
> & {
  items: JoinedItemFields | JoinedItemFields[] | null;
  profiles: ProfileJoin;
};

function extractCategoryName(categories: CategoryJoin): string {
  if (!categories) return 'Uncategorized';
  return Array.isArray(categories)
    ? categories[0]?.name || 'Uncategorized'
    : categories.name || 'Uncategorized';
}

function extractProfile(profile: ProfileJoin): AdminProfileSummary | null {
  if (!profile) return null;
  return Array.isArray(profile) ? (profile[0] ?? null) : profile;
}

function mapJoinedItem(row: JoinedItemFields | null): Item | null {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    type: row.status === 'found' ? 'found' : 'lost',
    dbStatus: row.status,
    category: extractCategoryName(row.categories),
    location: row.location,
    dateReported: row.date_lost_found,
    timeAgo: formatDisplayDate(row.date_lost_found),
    imageUrl: row.image_url || '',
    description: row.description,
    status: 'active',
  };
}

function escapeIlikePattern(value: string): string {
  return value.replace(/[%_\\]/g, '\\$&');
}

/**
 * Fetches live platform counts using PostgreSQL aggregate and GROUP BY functions:
 * `get_item_statistics()`, `get_report_status_counts()`, and `get_claim_statistics()`.
 */
export async function fetchAdminStats(
  supabase: SupabaseClient
): Promise<{ data: AdminStats | null; error: string | null }> {
  try {
    const [itemStatsRes, reportCountsRes, claimStatsRes] = await Promise.all([
      supabase.rpc('get_item_statistics'),
      supabase.rpc('get_report_status_counts'),
      supabase.rpc('get_claim_statistics'),
    ]);

    if (itemStatsRes.error) {
      throw itemStatsRes.error;
    }
    if (reportCountsRes.error) {
      throw reportCountsRes.error;
    }
    if (claimStatsRes.error) {
      throw claimStatsRes.error;
    }

    const statsRow = (
      Array.isArray(itemStatsRes.data) && itemStatsRes.data.length > 0
        ? itemStatsRes.data[0]
        : null
    ) as ItemStatisticsRow | null;

    const claimRow = (
      Array.isArray(claimStatsRes.data) && claimStatsRes.data.length > 0
        ? claimStatsRes.data[0]
        : null
    ) as ClaimStatisticsRow | null;

    const statusTotals: Record<ReportStatus, number> = {
      pending: 0,
      reviewed: 0,
      resolved: 0,
      dismissed: 0,
    };

    for (const row of (reportCountsRes.data ?? []) as ReportStatusCountRow[]) {
      if (row.status in statusTotals) {
        statusTotals[row.status] = Number(row.report_count) || 0;
      }
    }

    return {
      data: {
        totalItems: Number(statsRow?.total_items) || 0,
        lostItems: Number(statsRow?.lost_items) || 0,
        foundItems: Number(statsRow?.found_items) || 0,
        claimedItems: Number(statsRow?.claimed_items) || 0,
        returnedItems: Number(statsRow?.returned_items) || 0,
        itemsLast7Days: Number(statsRow?.items_last_7_days) || 0,
        itemsLast30Days: Number(statsRow?.items_last_30_days) || 0,
        totalClaims: Number(claimRow?.total_claims) || 0,
        pendingClaims: Number(claimRow?.pending_claims) || 0,
        pendingReports: statusTotals.pending,
        reviewedReports: statusTotals.reviewed,
        resolvedReports: statusTotals.resolved,
        dismissedReports: statusTotals.dismissed,
      },
      error: null,
    };
  } catch (err) {
    const pgError = err as { code?: string };
    if (pgError?.code === '42501') {
      return {
        data: null,
        error: 'Database permissions do not allow reading admin statistics for this account.',
      };
    }
    return {
      data: null,
      error: 'Unable to load moderation statistics right now. Please try again.',
    };
  }
}

/**
 * Fetches items grouped by category via PostgreSQL `get_category_item_counts()`.
 */
export async function fetchAdminCategoryCounts(
  supabase: SupabaseClient
): Promise<{ data: AdminCategoryCount[]; error: string | null }> {
  try {
    const { data, error } = await supabase.rpc('get_category_item_counts');
    if (error) {
      return { data: [], error: 'Unable to load category breakdown.' };
    }

    const mapped = ((data ?? []) as CategoryItemCountRow[]).map((row) => ({
      category_id: row.category_id,
      category_name: row.category_name,
      item_count: Number(row.item_count) || 0,
      lost_count: Number(row.lost_count) || 0,
      found_count: Number(row.found_count) || 0,
      returned_count: Number(row.returned_count) || 0,
    }));

    return { data: mapped, error: null };
  } catch {
    return { data: [], error: 'Unable to load category breakdown.' };
  }
}

/**
 * Fetches categories for admin item filtering.
 */
export async function fetchAdminCategories(
  supabase: SupabaseClient
): Promise<{ data: AdminCategoryOption[]; error: string | null }> {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('id, name')
      .order('name', { ascending: true });

    if (error) {
      return { data: [], error: 'Unable to load categories.' };
    }

    return { data: (data ?? []) as AdminCategoryOption[], error: null };
  } catch {
    return { data: [], error: 'Unable to load categories.' };
  }
}

/**
 * Fetches moderation reports from `public.reports` joined with `items` and reporter `profiles`.
 */
export async function fetchAdminReports(
  supabase: SupabaseClient,
  filters: {
    status: 'all' | ReportStatus;
    searchTitle: string;
  }
): Promise<{ data: AdminModerationReport[]; count: number | null; error: string | null }> {
  try {
    const trimmedSearch = filters.searchTitle.trim();
    const itemRelation = trimmedSearch ? 'items!inner' : 'items';

    let query = supabase
      .from('reports')
      .select(
        `id, item_id, reported_by, reason, description, status, created_at, updated_at, ${itemRelation}(id, user_id, title, description, status, location, date_lost_found, image_url, category_id, created_at, categories(name)), profiles(id, full_name, email, student_id, department)`,
        { count: 'exact' }
      )
      .order('created_at', { ascending: false })
      .limit(50);

    if (filters.status !== 'all') {
      query = query.eq('status', filters.status);
    }

    if (trimmedSearch) {
      query = query.ilike('items.title', `%${escapeIlikePattern(trimmedSearch)}%`);
    }

    const { data, count, error } = await query;

    if (error) {
      if (error.code === '42501') {
        return {
          data: [],
          count: null,
          error: 'Permission denied while loading reports. Ensure admin RLS policies are active.',
        };
      }
      return {
        data: [],
        count: null,
        error: 'Unable to load submitted reports right now. Please try again.',
      };
    }

    const mapped = ((data ?? []) as AdminReportRow[]).map((row) => {
      const joinedItem = Array.isArray(row.items) ? (row.items[0] ?? null) : row.items;
      return {
        id: row.id,
        itemId: row.item_id,
        reportedBy: row.reported_by,
        reason: row.reason,
        description: row.description,
        status: row.status,
        createdAt: row.created_at,
        createdAtLabel: formatDisplayDate(row.created_at),
        updatedAtLabel: formatDisplayDate(row.updated_at),
        reporter: extractProfile(row.profiles),
        item: mapJoinedItem(joinedItem),
      };
    });

    return {
      data: mapped,
      count: typeof count === 'number' ? count : mapped.length,
      error: null,
    };
  } catch {
    return {
      data: [],
      count: null,
      error: 'Unable to load submitted reports right now. Please try again.',
    };
  }
}

/**
 * Updates a moderation report's status in `public.reports`.
 */
export async function updateAdminReportStatus(
  supabase: SupabaseClient,
  reportId: string,
  nextStatus: ReportStatus
): Promise<{ updated: boolean; error: string | null }> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { updated: false, error: 'Your session expired. Please log in again.' };
    }

    const { data: updatedRows, error } = await supabase
      .from('reports')
      .update({ status: nextStatus })
      .eq('id', reportId)
      .select('id, status');

    if (error) {
      if (error.code === '42501') {
        return {
          updated: false,
          error: 'Permission denied by database RLS policy while updating this report.',
        };
      }
      return {
        updated: false,
        error: 'Could not update report status right now. Please try again.',
      };
    }

    if (!updatedRows || updatedRows.length === 0) {
      return {
        updated: false,
        error: 'Report status could not be updated. Check admin database permissions.',
      };
    }

    return { updated: true, error: null };
  } catch {
    return {
      updated: false,
      error: 'A network error occurred while updating report status.',
    };
  }
}

/**
 * Fetches items from the `public.item_details` PostgreSQL view with database-backed filtering.
 */
export async function fetchAdminItems(
  supabase: SupabaseClient,
  filters: {
    status: 'all' | ItemDbStatus;
    categoryId: string;
    searchTitle: string;
  }
): Promise<{ data: AdminItemEntry[]; count: number | null; error: string | null }> {
  try {
    let query = supabase
      .from('item_details')
      .select(
        'id, user_id, category_id, title, description, status, location, date_lost_found, image_url, category_name, owner_name, created_at, updated_at',
        { count: 'exact' }
      )
      .order('created_at', { ascending: false })
      .limit(50);

    if (filters.status !== 'all') {
      query = query.eq('status', filters.status);
    }

    if (filters.categoryId) {
      query = query.eq('category_id', filters.categoryId);
    }

    const trimmedSearch = filters.searchTitle.trim();
    if (trimmedSearch) {
      query = query.ilike('title', `%${escapeIlikePattern(trimmedSearch)}%`);
    }

    const { data, count, error } = await query;

    if (error) {
      return {
        data: [],
        count: null,
        error: 'Unable to load items right now. Please try again.',
      };
    }

    const entries: AdminItemEntry[] = ((data ?? []) as ItemDetailsViewRow[]).map((row) => ({
      item: {
        id: row.id,
        userId: row.user_id,
        title: row.title,
        type: row.status === 'found' ? 'found' : 'lost',
        dbStatus: row.status,
        category: row.category_name || 'Uncategorized',
        location: row.location,
        dateReported: row.date_lost_found,
        timeAgo: formatDisplayDate(row.date_lost_found),
        imageUrl: row.image_url || '',
        description: row.description,
        status: 'active',
      },
      createdAtLabel: formatDisplayDate(row.created_at),
      ownerName: row.owner_name,
    }));

    return {
      data: entries,
      count: typeof count === 'number' ? count : entries.length,
      error: null,
    };
  } catch {
    return {
      data: [],
      count: null,
      error: 'Unable to load items right now. Please try again.',
    };
  }
}

/**
 * Deletes an inappropriate item from `public.items` as an admin.
 * Existing ON DELETE CASCADE foreign keys on `public.claims` and `public.reports`
 * remove dependent records automatically.
 */
export async function deleteItemAsAdmin(
  supabase: SupabaseClient,
  itemId: string
): Promise<{ deleted: boolean; error: string | null }> {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { deleted: false, error: 'Your session expired. Please log in again.' };
    }

    const { data: deletedRows, error } = await supabase
      .from('items')
      .delete()
      .eq('id', itemId)
      .select('id');

    if (error) {
      if (error.code === '42501') {
        return {
          deleted: false,
          error: 'Permission denied by database RLS policy while deleting this item.',
        };
      }
      return {
        deleted: false,
        error: 'Could not remove this item right now. Please try again.',
      };
    }

    if (!deletedRows || deletedRows.length === 0) {
      return {
        deleted: false,
        error: 'Item could not be deleted. Check admin database permissions or refresh.',
      };
    }

    return { deleted: true, error: null };
  } catch {
    return {
      deleted: false,
      error: 'A network error occurred while deleting this item.',
    };
  }
}
