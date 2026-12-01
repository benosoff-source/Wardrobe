import { useState } from "react";
import { useLife } from "./Life";
import { forgetPhotoKey, loadPhotoKey, savePhotoKey } from "./photoRecipe";

const STEPS = [
  "On GitHub, open Settings, then Developer settings, then Personal access tokens, then Fine-grained tokens. Generate a new token.",
  "Resource owner is your own account. Repository access: only life-data. If the repository is missing, create the private repo benosoff-source/life-data first.",
  "Permissions: Contents, read and write. Leave everything else at no access.",
  "Generate the token and paste it below. It is stored only in this browser, sent only to GitHub, and never written into the public app.",
  "A collaborator on life-data uses their own token the same way. Recipes and plans are shared. This wardrobe is Ben's.",
];

export function Settings() {
  const life = useLife();
  const [token, setToken] = useState("");
  const [photoKey, setPhotoKey] = useState("");
  const [photoSaved, setPhotoSaved] = useState(() => Boolean(loadPhotoKey()));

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
      <label className="field">
        <span>Photo key</span>
        <input
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={photoKey}
          placeholder={photoSaved ? "A photo key is saved" : "Optional"}
          onChange={(event) => setPhotoKey(event.target.value)}
        />
      </label>
      <div className="action-bar">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!photoKey.trim()}
          onClick={() => {
            savePhotoKey(photoKey);
            setPhotoKey("");
            setPhotoSaved(true);
          }}
        >
          Save photo key
        </button>
        {photoSaved ? (
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              forgetPhotoKey();
              setPhotoKey("");
              setPhotoSaved(false);
            }}
          >
            Forget photo key
          </button>
        ) : null}
      </div>
      <p className="version-stamp">Version {__APP_VERSION__}</p>
    </section>
  );
}
