import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const OUT = "dist-page";
/** Rassemble l'application en un seul fichier HTML, pour la partager comme page Claude. */
const singleFile = (): Plugin => ({
  name: "single-file",
  // Après l'écriture : Vite a fini de remplacer ses marqueurs internes.
  closeBundle() {
    const read = (ext: string) => readdirSync(`${OUT}/assets`).filter((f) => f.endsWith(ext)).map((f) => readFileSync(`${OUT}/assets/${f}`, "utf8")).join("\n");
    const icon = `data:image/svg+xml;base64,${readFileSync("public/icon.svg").toString("base64")}`;
    const css = read(".css"), js = read(".js").replaceAll("</script", "<\\/script").replaceAll("./icon.svg", icon);
    const page = readFileSync(`${OUT}/index.html`, "utf8")
      .replace(/<link rel="(icon|apple-touch-icon|stylesheet|modulepreload)"[^>]*>|<script type="module"[^>]*><\/script>/g, "")
      .replace("</head>", () => `<style>${css}</style></head>`)
      .replace("</body>", () => `<script type="module">${js}</script></body>`);
    writeFileSync(`${OUT}/index.html`, page);
    rmSync(`${OUT}/assets`, { recursive: true });
  },
});

export default defineConfig(({ mode }) => mode === "page"
  ? { base: "./", publicDir: false, plugins: [react(), singleFile()], build: { outDir: OUT, assetsInlineLimit: 1e6, cssCodeSplit: false, rolldownOptions: { output: { codeSplitting: false } } } }
  : { plugins: [react()] });
