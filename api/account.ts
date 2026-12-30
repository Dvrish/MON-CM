import { bearer, json } from "../server/ai.js";
import { admin, userIdFrom } from "../server/deps.js";

/** Suppression définitive du compte : toutes les tables suivent par « on delete cascade ». */
export async function DELETE(request: Request) {
  try {
    const db = admin();
    const token = bearer(request);
    const id = token ? await userIdFrom(db, token) : null;
    if (!id) return json(401, { error: "Ta session a expiré. Reconnecte-toi." });
    const { error } = await db.auth.admin.deleteUser(id);
    if (error) throw error;
    return json(200, { ok: true });
  } catch (e) {
    console.error("account_delete_error", e instanceof Error ? e.message : "unknown");
    return json(500, { error: "Le compte n'a pas été supprimé. Réessaie." });
  }
}
