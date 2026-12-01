import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/bodoni-moda/wght.css";
import "@fontsource-variable/bodoni-moda/wght-italic.css";
import "@fontsource-variable/outfit/wght.css";
import { App } from "./App";
import "./styles.css";

try {
  localStorage.removeItem("life-photo-key");
} catch {
  /* This browser is not storing anything. */
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
