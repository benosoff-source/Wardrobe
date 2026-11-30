import { useEffect, useState } from "react";
import { registerSW } from "virtual:pwa-register";

let started = false;

export function UpdateToast() {
  const [due, setDue] = useState(false);

  useEffect(() => {
    if (started || !("serviceWorker" in navigator)) return;
    started = true;
    registerSW({
      immediate: true,
      onNeedReload() {
        setDue(true);
      },
      onRegisteredSW(_url, registration) {
        const check = () => {
          void registration?.update();
        };
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") check();
        });
        window.addEventListener("focus", check);
        window.setInterval(() => {
          if (document.visibilityState === "visible") check();
        }, 60 * 60 * 1000);
        check();
      },
    });
  }, []);

  useEffect(() => {
    if (!due) return;
    let last = Date.now();
    const bump = () => {
      last = Date.now();
    };
    window.addEventListener("pointerdown", bump, { passive: true });
    window.addEventListener("keydown", bump);
    window.addEventListener("touchstart", bump, { passive: true });
    const timer = window.setInterval(() => {
      const hidden = document.visibilityState === "hidden";
      const idle = Date.now() - last > 20000;
      if (hidden || idle) window.location.reload();
    }, 1000);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
      window.removeEventListener("touchstart", bump);
    };
  }, [due]);

  if (!due) return null;
  return (
    <button type="button" className="update-toast" onClick={() => window.location.reload()}>
      New version, tap to refresh
    </button>
  );
}
