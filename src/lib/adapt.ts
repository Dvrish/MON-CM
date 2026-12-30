import type { Network } from "../../shared/types";

/** L'accueil adaptatif : quatre réponses décident des thèmes, du rythme et du ton de départ. */
export const JOBS = [
  { id: "salarie", label: "Salarié(e)", hint: "Je veux être reconnu(e) dans mon domaine", pillars: ["Mes coulisses", "Mon savoir-faire", "Mon parcours"], voice: "Simple, concrète, professionnelle sans être corporate" },
  { id: "independant", label: "Indépendant(e)", hint: "Je cherche des clients", pillars: ["Résultats clients", "Ma méthode", "Vie d'indépendant"], voice: "Directe, utile, preuves à l'appui" },
  { id: "entreprise", label: "Entrepreneur(e)", hint: "Je porte une marque ou une équipe", pillars: ["Construire l'entreprise", "L'équipe", "Mon marché"], voice: "Franche, à hauteur d'humain" },
  { id: "etudiant", label: "Étudiant(e) ou junior", hint: "Je débute et je veux me faire remarquer", pillars: ["Ce que j'apprends", "Mes projets", "Mon premier poste"], voice: "Curieuse, sincère, détendue" },
  { id: "createur", label: "Créateur(trice)", hint: "Je développe une communauté", pillars: ["Mes créations", "Les coulisses", "Mes inspirations"], voice: "Vivante, visuelle, proche" },
] as const;
export type JobId = (typeof JOBS)[number]["id"];

export const GOALS = ["Trouver un emploi", "Trouver des clients", "Être reconnu(e) comme expert(e)", "Faire grandir ma communauté"] as const;

export const HOURS = [
  { value: 1, label: "1 heure", hint: "L'essentiel" },
  { value: 3, label: "3 heures", hint: "Un bon rythme" },
  { value: 5, label: "5 heures ou plus", hint: "Accélérer" },
] as const;

export interface Rhythm { postsPerWeek: number; questionsPerWeek: number; networks: number }

export function rhythm(hours: number): Rhythm {
  if (hours <= 1) return { postsPerWeek: 1, questionsPerWeek: 1, networks: 1 };
  if (hours <= 3) return { postsPerWeek: 2, questionsPerWeek: 3, networks: 2 };
  return { postsPerWeek: 3, questionsPerWeek: 5, networks: 4 };
}

export function suggestedNetworks(job: JobId, goal: string): Network[] {
  if (job === "createur" || goal === GOALS[3]) return ["instagram", "tiktok", "facebook", "linkedin"];
  if (job === "entreprise") return ["linkedin", "facebook", "instagram", "tiktok"];
  return ["linkedin", "instagram", "facebook", "tiktok"];
}

export function startingProfile(a: { job: JobId; goal: string; networks: Network[]; hours: number }) {
  const job = JOBS.find((j) => j.id === a.job)!;
  return { job: job.label, goal: a.goal, networks: a.networks, hours: a.hours, pillars: [...job.pillars], voice: job.voice, limits: "", posts_per_week: rhythm(a.hours).postsPerWeek };
}
