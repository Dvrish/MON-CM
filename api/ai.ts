import { handleAi, json } from "../server/ai.js";
import { realDeps } from "../server/deps.js";

export const config = { maxDuration: 120 };

export async function POST(request: Request) {
  try {
    return await handleAi(request, realDeps());
  } catch (e) {
    console.error("ai_setup_error", e instanceof Error ? e.message : "unknown");
    return json(500, { error: "Le service est momentanément indisponible." });
  }
}
