import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "@fontsource-variable/bodoni-moda/wght.css";
import "@fontsource-variable/outfit/wght.css";
import { App } from "./app";
import { themeKey } from "./storage";
import "./styles.css";

const saved = localStorage.getItem(themeKey());
if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved;

registerSW({ immediate: true });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
