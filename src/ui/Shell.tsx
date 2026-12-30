import { useEffect } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router";
import { useApp } from "./app";
import { Brand } from "./Login";
import { Onboarding } from "./Onboarding";
import { TodayPage } from "./Today";
import { PostsPage } from "./Posts";
import { NotebookPage } from "./Notebook";
import { SettingsPage } from "./Settings";

const NAV = [
  ["/", "Page du jour", "M5 3h14v18H5zM9 3v18M12 8h4M12 12h4"],
  ["/carnet", "Mon carnet", "M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"],
  ["/posts", "Posts", "M4 4h16v11l-5 5H4zM15 20v-5h5"],
  ["/reglages", "Réglages", "M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4"],
] as const;

export function Shell() {
  const { data, account } = useApp();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  if (!data.profile) return <Onboarding />;
  const waiting = data.posts.filter((p) => p.status === "new").length;
  return <div className="shell">
    <header className="side">
      <Brand />
      <nav aria-label="Navigation principale">{NAV.map(([to, label, d]) => <NavLink key={to} to={to} end={to === "/"}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg><span>{label}</span>
        {to === "/posts" && waiting > 0 && <b className="badge" aria-label={`${waiting} à relire`}>{waiting}</b>}
      </NavLink>)}</nav>
      {account.demo && <p className="demo">{account.demo === "example" ? "Exemple fictif" : "Démo dans ce navigateur"}. {account.aiLabel}.</p>}
    </header>
    <main className="page">
      {account.tryOwn && <p className="tour"><span>Tu feuillettes le carnet d'Awa, une traiteur imaginaire. Tu peux tout toucher.</span><button className="btn" onClick={account.tryOwn}>Ouvrir mon propre carnet</button></p>}
      <Routes>
      <Route path="/" element={<TodayPage profile={data.profile} />} />
      <Route path="/carnet/:id?" element={<NotebookPage />} />
      <Route path="/posts" element={<PostsPage />} />
      <Route path="/reglages" element={<SettingsPage key={data.profile.user_id} profile={data.profile} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></main>
  </div>;
}
