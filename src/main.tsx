import "@fontsource-variable/manrope";
import "@fontsource-variable/sora";
import "./styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { Root } from "./ui/Root";

createRoot(document.getElementById("root")!).render(<StrictMode><BrowserRouter><Root /></BrowserRouter></StrictMode>);
