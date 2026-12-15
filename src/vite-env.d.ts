/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare const __APP_VERSION__: string;

interface ImportMetaEnv {
  readonly VITE_OWNER?: "ben" | "grace";
  /** `health` renders only the calorie tracker, for a later standalone build. */
  readonly VITE_SURFACE?: "health";
}
