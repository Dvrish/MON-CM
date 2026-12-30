import type { Post } from "../../shared/types";
import { useApp } from "./app";

/** Aperçu proche du réseau : on juge l'accroche avant la coupure, pas un bloc de texte. */
export function Preview({ post, text }: { post: Post; text: string }) {
  const { data } = useApp();
  const name = data.profile!.name;
  if (post.network === "instagram") {
    const lines = text.split("\n");
    const slides = lines.filter((l) => /^visuel \d+\s*:/i.test(l)).map((l) => l.replace(/^visuel \d+\s*:\s*/i, ""));
    const caption = lines.filter((l) => !/^visuel \d+\s*:/i.test(l)).join("\n").replace(/^\s*légende\s*:\s*/i, "").trim();
    if (slides.length) return <div className="pv"><Who name={name} />
      <ol className="slides" tabIndex={0} aria-label="Visuels du carrousel">{slides.map((s, i) => { const quote = /«\s*(.+?)\s*»/.exec(s)?.[1]; const note = quote ? s.replace(/«.+?»/, "").replace(/^[\s,(]+|[\s)]+$/g, "") : "";
        return <li key={i}><b>{quote ?? s}</b>{note && <small>{note}</small>}<i>{i + 1} sur {slides.length}</i></li>; })}</ol>
      {caption && <p className="text">{caption}</p>}</div>;
  }
  if (post.network === "tiktok") return <div className="pv script">{text.split("\n").filter((l) => l.trim()).map((l, i) => { const m = /^\s*\(([^)]+)\)\s*(.*)$/.exec(l);
    return <p key={i}>{m && <small>{m[1]}</small>}{m ? m[2] : l}</p>; })}</div>;
  const cut = post.network === "linkedin" ? 210 : 477;
  return <div className="pv"><Who name={name} /><p className="text">{text.length > cut ? <>{text.slice(0, cut)}<span className="cut">voir plus</span>{text.slice(cut)}</> : text}</p></div>;
}
const Who = ({ name }: { name: string }) => <p className="who"><b aria-hidden="true">{name[0]?.toUpperCase()}</b>{name}</p>;
