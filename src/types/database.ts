export type UserRole = 'student' | 'faculty' | 'staff' | 'admin';
export type ItemDbStatus = 'lost' | 'found' | 'claimed' | 'returned';
export type ClaimStatus = 'pending' | 'approved' | 'rejected';
export type ReportStatus = 'pending' | 'reviewed' | 'resolved' | 'dismissed';

export interface Profile {
  id: string; // Foreign key referencing auth.users(id)
  full_name: string;
  email: string;
  phone: string | null;
  student_id: string | null;
  department: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface DbCategory {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
}

export interface DbItem {
  id: string;
  user_id: string; // Foreign key referencing public.profiles(id)
  category_id: string; // Foreign key referencing public.categories(id)
  title: string;
  description: string;
  status: ItemDbStatus;
  location: string;
  date_lost_found: string; // ISO date string (YYYY-MM-DD)
  image_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbClaim {
  id: string;
  item_id: string; // Foreign key referencing public.items(id)
  claimant_id: string; // Foreign key referencing public.profiles(id)
  message: string;
  status: ClaimStatus;
  created_at: string;
  updated_at: string;
}

export interface DbReport {
  id: string;
  item_id: string; // Foreign key referencing public.items(id)
  reported_by: string; // Foreign key referencing public.profiles(id)
  reason: string;
  description: string | null;
  status: ReportStatus;
  created_at: string;
  updated_at: string;
}

export interface ItemDetailsViewRow {
  id: string;
  user_id: string;
  category_id: string;
  title: string;
  description: string;
  status: ItemDbStatus;
  location: string;
  date_lost_found: string;
  image_url: string | null;
  category_name: string;
  owner_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface ItemStatisticsRow {
  total_items: number;
  lost_items: number;
  found_items: number;
  claimed_items: number;
  returned_items: number;
  items_last_7_days: number;
  items_last_30_days: number;
}

export interface ClaimStatisticsRow {
  total_claims: number;
  pending_claims: number;
  approved_claims: number;
  rejected_claims: number;
}

export interface CategoryItemCountRow {
  category_id: string;
  category_name: string;
  item_count: number;
  lost_count: number;
  found_count: number;
  returned_count: number;
}

export interface ReportStatusCountRow {
  status: ReportStatus;
  report_count: number;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: {
          id: string;
          full_name: string;
          email: string;
          phone?: string | null;
          student_id?: string | null;
          department?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          phone?: string | null;
          student_id?: string | null;
          department?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: DbCategory;
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      items: {
        Row: DbItem;
        Insert: {
          id?: string;
          user_id: string;
          category_id: string;
          title: string;
          description: string;
          status?: ItemDbStatus;
          location: string;
          date_lost_found: string;
          image_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          category_id?: string;
          title?: string;
          description?: string;
          status?: ItemDbStatus;
          location?: string;
          date_lost_found?: string;
          image_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      claims: {
        Row: DbClaim;
        Insert: {
          id?: string;
          item_id: string;
          claimant_id: string;
          message: string;
          status?: ClaimStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          item_id?: string;
          claimant_id?: string;
          message?: string;
          status?: ClaimStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      reports: {
        Row: DbReport;
        Insert: {
          id?: string;
          item_id: string;
          reported_by: string;
          reason: string;
          description?: string | null;
          status?: ReportStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          item_id?: string;
          reported_by?: string;
          reason?: string;
          description?: string | null;
          status?: ReportStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      item_details: {
        Row: ItemDetailsViewRow;
        Relationships: [];
      };
    };
    Functions: {
      get_my_role: {
        Args: Record<string, never>;
        Returns: string | null;
      };
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      get_item_statistics: {
        Args: Record<string, never>;
        Returns: ItemStatisticsRow[];
      };
      get_category_item_counts: {
        Args: Record<string, never>;
        Returns: CategoryItemCountRow[];
      };
      get_report_status_counts: {
        Args: Record<string, never>;
        Returns: ReportStatusCountRow[];
      };
      get_claim_statistics: {
        Args: Record<string, never>;
        Returns: ClaimStatisticsRow[];
      };
    };
  };
}
