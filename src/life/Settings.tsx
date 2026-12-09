import { useState } from "react";
import type { SectionPalette } from "../looks/sectionPalette";
import { useLife } from "./Life";

const STEPS = [
  "On GitHub, open Settings, then Developer settings, then Personal access tokens, then Fine-grained tokens. Generate a new token.",
  "Resource owner is your own account. Repository access: only life-data. If the repository is missing, create the private repo benosoff-source/life-data first.",
  "Permissions: Contents, read and write. Leave everything else at no access.",
  "Generate the token and paste it below. It is stored only in this browser, sent only to GitHub, and never written into the public app.",
  "A collaborator on life-data uses their own token the same way. Recipes and plans are shared. This wardrobe is Ben's.",
];

export function Settings({ palette, onPalette }: { palette: SectionPalette; onPalette: (palette: SectionPalette) => void }) {
  const life = useLife();
  const [token, setToken] = useState("");

  const save = async () => {
    try {
      await life.connect(token);
      setToken("");
    } catch {
      /* The error toast already has the reason. */
    }
  };

  return (
    <section className="life-settings">
      <p className="eyebrow">This phone</p>
      <h2 className="step-title">Settings</h2>
      <p className="lede">
        The app is public. The recipes, plans and lists live in the private repository <em>life-data</em>. This phone needs a
        key of its own.
      </p>
      <ol className="token-steps">
        {STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <label className="field">
        <span>Fine-grained token</span>
        <input
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={token}
          placeholder={life.connected ? "A token is already saved" : "github_pat_…"}
          onChange={(event) => setToken(event.target.value)}
        />
      </label>
      <div className="action-bar">
        <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={!token.trim()}>
          Save on this phone
        </button>
        {life.connected ? (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => life.disconnect()}
          >
            Forget token
          </button>
        ) : null}
      </div>
      <p className="eyebrow">Section colours</p>
      <h2 className="step-title">Which room</h2>
      <p className="lede">Outfits stays orange and green. Recipes and Budget can take on their own colours, or keep the orange bands.</p>
      <div className="segment" role="group" aria-label="Section colours">
        {(
          [
            ["full", "Full colour"],
            ["band", "Orange band"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={palette === id} onClick={() => onPalette(id)}>
            {label}
          </button>
        ))}
      </div>
      <p className="version-stamp">Version {__APP_VERSION__}</p>
    </section>
  );
}
