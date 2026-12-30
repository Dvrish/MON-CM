import type { Data } from "./store";
import { startingProfile } from "./adapt";

/** Personnage fictif : montre l'application en cours d'usage, à toutes les étapes. */
export function exampleData(at = new Date()): Data {
  const ago = (days: number) => new Date(at.getTime() - days * 864e5).toISOString();
  const u = "example";
  const story = (id: string, days: number, title: string, text: string, result: string, lesson: string, highlights: string[], note: string) => ({ id, user_id: u, title, story: text, result, lesson, highlights, note, created_at: ago(days) });
  const post = (id: string, story_id: string, title: string, network: "linkedin" | "instagram", status: "new" | "approved" | "published", days: number, text: string) =>
    ({ id, user_id: u, story_id, title, network, text, status, reason: "", created_at: ago(days), decided_at: status === "new" ? null : ago(days), published_at: status === "published" ? ago(0) : null });
  return {
    profile: { user_id: u, name: "Awa", ...startingProfile({ job: "independant", goal: "Trouver des clients", networks: ["linkedin", "instagram"], hours: 3 }), job: "Traiteur à son compte", pillars: ["Coulisses de cuisine", "Ma méthode", "Vie d'indépendante"], limits: "Le nom de mes clients. Mes tarifs." },
    stories: [
      story("s1", 1, "Le mariage de 180 couverts", "Le camion frigorifique est tombé en panne à 9 h, le matin d'un mariage de 180 couverts. J'ai appelé deux confrères et loué une chambre froide à dix minutes de la salle. Le service a commencé à l'heure. Personne n'a rien su, sauf la mariée, qui m'a serrée dans ses bras.", "180 couverts servis à l'heure", "J'ai maintenant deux numéros de secours pour chaque étape.", ["en panne à 9 h", "180 couverts", "Personne n'a rien su, sauf la mariée"], "La mariée, c'est ta chute !"),
      story("s2", 4, "Ma première carte sans viande", "Une cliente voulait un buffet sans viande pour 60 personnes qui n'en avaient pas l'habitude. J'ai fait goûter quatre plats à mes voisins pendant deux semaines. Le jour J, il ne restait rien.", "60 personnes, aucun reste", "Je fais goûter avant de proposer.", ["60 personnes", "à mes voisins pendant deux semaines", "il ne restait rien"], "Des voisins testeurs, j'adore."),
      story("s3", 9, "Le jour où j'ai quitté le restaurant", "Après six ans en cuisine de restaurant, j'ai commencé seule avec une plaque et deux glacières. Mon premier client était mon ancien chef.", "", "", ["six ans", "une plaque et deux glacières", "Mon premier client était mon ancien chef"], "Quelle histoire ! On en fait un post ?"),
    ],
    questions: [
      { id: "q1", user_id: u, status: "done", followed: false, story_id: "s1", created_at: ago(0), turns: [{ q: "Quel imprévu as-tu réglé sans que le client s'en rende compte ?", a: "Le camion frigorifique en panne le matin d'un mariage de 180 couverts." }] },
      { id: "q2", user_id: u, status: "skipped", followed: false, story_id: null, created_at: ago(3), turns: [{ q: "Qu'est-ce que tu factures trop peu ?", a: null }] },
    ],
    posts: [
      post("p1", "s1", "Le mariage de 180 couverts", "linkedin", "new", 0, "9 h du matin, un mariage de 180 couverts, et le camion frigorifique ne démarre plus.\n\nJ'ai appelé deux confrères. Le deuxième connaissait une chambre froide à dix minutes de la salle. On a tout transféré avant 11 h.\n\nLe service a commencé à l'heure. Personne n'a rien su, sauf la mariée, qui m'a serrée dans ses bras.\n\nDepuis, j'ai deux numéros de secours pour chaque étape : le froid, le transport, le personnel.\n\nEt toi, qui appelles-tu quand tout s'arrête le jour J ?"),
      post("p2", "s1", "Le mariage de 180 couverts", "instagram", "new", 0, "Visuel 1 : « 9 h. 180 couverts. Plus de camion. » (photo du camion ouvert)\nVisuel 2 : « Deux appels. » (téléphone sur le plan de travail)\nVisuel 3 : « Une chambre froide à 10 minutes. » (caisses en transfert)\nVisuel 4 : « Service à l'heure. » (buffet dressé)\n\nLégende : Personne n'a rien su, sauf la mariée. Depuis, j'ai deux numéros de secours pour chaque étape. Et toi, ton plan B ?\n\n#traiteur #coulisses #mariage"),
      post("p3", "s2", "Ma première carte sans viande", "linkedin", "approved", 2, "60 invités, aucun plat de viande, et la moitié de la salle qui n'y croyait pas.\n\nPendant deux semaines, j'ai fait goûter quatre plats à mes voisins. Deux ont été refaits. Un a disparu de la carte.\n\nLe jour J, il ne restait rien sur le buffet.\n\nJe ne propose plus jamais un plat que personne n'a goûté.\n\nTu testes tes idées sur qui, avant de les vendre ?"),
      post("p4", "s2", "Ma première carte sans viande", "instagram", "published", 2, "Visuel 1 : « 60 invités. Zéro viande. » (buffet vu du dessus)\nVisuel 2 : « Goûté par tout l'immeuble. » (assiettes chez les voisins)\nVisuel 3 : « Il n'est rien resté. » (plats vides)\n\nLégende : Merci à mes voisins, meilleurs critiques de la ville.\n\n#traiteur #buffet"),
    ],
    rules: [{ id: "r1", user_id: u, text: "Ne jamais commencer par une question.", created_at: ago(5) }],
  };
}
