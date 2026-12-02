import type { ItemDbStatus } from './database';

export type ItemType = 'lost' | 'found';

export type ItemStatus = 'active' | 'in_claim' | 'reunited' | 'archived';

export interface Item {
  id: string;
  userId?: string;
  title: string;
  type: ItemType;
  dbStatus?: ItemDbStatus;
  category: string;
  location: string;
  campusZone?: string;
  dateReported: string; // ISO date string or formatted
  timeAgo: string;
  imageUrl: string;
  description: string;
  contactAvailable?: boolean;
  status: ItemStatus;
  rewardOffered?: boolean;
}

export interface Category {
  id: string;
  name: string;
  iconName: string;
  count?: number;
}

export interface CampusLocation {
  id: string;
  name: string;
  shortName: string;
  zone: string;
}

export interface StatMetric {
  id: string;
  label: string;
  value: string;
  subtext: string;
  badge?: string;
}

export interface ReunionStory {
  id: string;
  itemTitle: string;
  itemCategory: string;
  quote: string;
  studentRole: string;
  date: string;
  verified: boolean;
  imageUrl?: string;
}

export * from './database';
