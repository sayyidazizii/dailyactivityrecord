export type ColorKey =
  | "gray"
  | "brown"
  | "orange"
  | "yellow"
  | "green"
  | "blue"
  | "teal"
  | "purple"
  | "pink"
  | "red";

/** Kategori milik masing-masing user (tabel public.categories) */
export interface Category {
  id: string;
  user_id: string;
  name: string;
  emoji: string;
  color: ColorKey;
  position: number;
  created_at: string;
}

export type Status = "planned" | "in_progress" | "done" | "skipped";

export interface Activity {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category_id: string | null;
  /** true = tampil di beranda & profil (bila profil publik) */
  is_posted: boolean;
  status: Status;
  start_at: string;
  end_at: string;
  created_at: string;
  updated_at: string;
  photo_count: number;
}

export interface Profile {
  id: string;
  username: string;
  full_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  is_public: boolean;
  created_at: string;
}

export interface ActivityPhoto {
  id: string;
  activity_id: string;
  user_id: string;
  path: string;
  created_at: string;
}

export const PHOTO_BUCKET = "activity-photos";
