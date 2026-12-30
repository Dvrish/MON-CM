export const NETWORKS = ["linkedin", "instagram", "tiktok", "facebook"] as const;
export type Network = (typeof NETWORKS)[number];
export const NETWORK_LABEL: Record<Network, string> = {
  linkedin: "LinkedIn", instagram: "Instagram", tiktok: "TikTok", facebook: "Facebook",
};

export interface Profile {
  user_id: string; name: string; job: string; goal: string; networks: Network[]; hours: number;
  pillars: string[]; voice: string; limits: string; posts_per_week: number;
}
export interface Story { id: string; user_id: string; title: string; story: string; result: string; lesson: string; highlights: string[]; note: string; created_at: string }
export interface Turn { q: string; a: string | null }
export interface Question {
  id: string; user_id: string; turns: Turn[]; status: "open" | "done" | "skipped";
  followed: boolean; story_id: string | null; created_at: string;
}
export type PostStatus = "new" | "approved" | "refused" | "published";
export interface Post {
  id: string; user_id: string; story_id: string | null; title: string; network: Network; text: string;
  status: PostStatus; reason: string; created_at: string; decided_at: string | null; published_at: string | null;
}
export interface Rule { id: string; user_id: string; text: string; created_at: string }

/** Texte à trous, par exemple « [chiffre à compléter] ». Même règle que la contrainte SQL posts_no_hole. */
export const hasHole = (text: string) => /\[[^\]]*(compl[ée]ter|remplir|xx)[^\]]*\]/i.test(text);
