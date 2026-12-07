import { COLORS, UNCATEGORIZED, type CategoryView } from "@/lib/categories";
import type { ColorKey, Status } from "@/lib/types";

export interface FeedItem {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  status: Status;
  start_at: string;
  end_at: string;
  profile: { username: string; full_name: string | null; is_public: boolean } | null;
  category: { name: string; emoji: string; color: ColorKey } | null;
  photos: { id: string; path: string; url: string | null }[];
  like_count: number;
  comment_count: number;
  /** user yang sedang login sudah menyukai postingan ini */
  liked: boolean;
}

export const FEED_SELECT =
  "id, user_id, title, description, status, start_at, end_at," +
  " profile:profiles!activities_user_id_fkey(username, full_name, is_public)," +
  " category:categories(name, emoji, color)," +
  " photos:activity_photos(id, path, created_at)," +
  " likes:post_likes(count), comments:post_comments(count)";

export function feedCategory(c: FeedItem["category"]): CategoryView {
  if (!c) return UNCATEGORIZED;
  return { ...(COLORS[c.color] ?? COLORS.gray), id: null, name: c.name, emoji: c.emoji };
}
