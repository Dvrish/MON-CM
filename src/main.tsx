import "@fontsource/gochi-hand";
import "@fontsource-variable/nunito-sans";
import "./styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, MemoryRouter } from "react-router";
import { Root } from "./ui/Root";

// Dans une page Claude, l'adresse n'appartient pas à l'application.
const Router = import.meta.env.MODE === "page" ? MemoryRouter : BrowserRouter;

createRoot(document.getElementById("root")!).render(<StrictMode><Router><Root /></Router></StrictMode>);
