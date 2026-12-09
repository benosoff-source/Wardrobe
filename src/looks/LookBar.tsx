import { LOOKS, useLook } from "./useLook";

export function LookBar() {
  const [look, setLook] = useLook();
  return (
    <div className="look-bar" role="group" aria-label="Visual designs">
      <span>Look</span>
      <button type="button" aria-pressed={look === null} onClick={() => setLook(null)}>
        Now
      </button>
      {LOOKS.map((item) => (
        <button key={item.id} type="button" aria-pressed={look === item.id} onClick={() => setLook(item.id)}>
          {item.label}
        </button>
      ))}
    </div>
  );
}
