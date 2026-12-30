import { useEffect } from "react";
import { NavLink, Navigate, Route, Routes, useLocation } from "react-router";
import { useApp } from "./app";
import { Brand } from "./Login";
import { Onboarding } from "./Onboarding";
import { TodayPage } from "./Today";
import { InterviewPage } from "./Interview";
import { PostsPage } from "./Posts";
import { StoriesPage } from "./Stories";
import { SettingsPage } from "./Settings";

const NAV = [
  ["/", "Aujourd'hui", "M4 11l8-7 8 7v9H4z"],
  ["/interview", "Interview", "M4 5h16v11H11l-5 4v-4H4z"],
  ["/posts", "Posts", "M5 4h14v16H5zM8 9h8M8 13h8M8 17h4"],
  ["/histoires", "Histoires", "M6 4h12v16l-6-4-6 4z"],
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
        {to === "/posts" && waiting > 0 && <b className="badge" aria-label={`${waiting} à valider`}>{waiting}</b>}
      </NavLink>)}</nav>
      {account.demo && <p className="demo">{account.demo === "example" ? "Exemple fictif" : "Démo dans ce navigateur"}. {account.aiLabel}.</p>}
    </header>
    <main className="page">
      {account.tryOwn && <p className="tour"><span>Tu visites l'espace d'Awa, une traiteur imaginaire. Tu peux tout toucher.</span><button className="btn" onClick={account.tryOwn}>Essayer avec mes histoires</button></p>}
      <Routes>
      <Route path="/" element={<TodayPage profile={data.profile} />} />
      <Route path="/interview" element={<InterviewPage />} />
      <Route path="/posts" element={<PostsPage />} />
      <Route path="/histoires" element={<StoriesPage />} />
      <Route path="/reglages" element={<SettingsPage key={data.profile.user_id} profile={data.profile} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></main>
  </div>;
}
