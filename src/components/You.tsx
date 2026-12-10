import { useState, type ReactNode } from "react";
import { TEES, TROUSERS } from "../data/wardrobe";
import { useLife } from "../life/Life";
import {
  BEARDS,
  BODIES,
  EYES,
  FACES,
  GLASSES,
  HAIR,
  HAIR_COLOURS,
  SKINS,
  type Person,
} from "../logic/person";
import { Figure } from "./Figure";

const preview = {
  trousers: TROUSERS.find((item) => item.id === "black-herringbone") ?? TROUSERS[0],
  tee: TEES.find((item) => item.id === "tee-black") ?? TEES[0],
  knit: null,
  fleece: null,
  coat: null,
  hat: null,
  shoe: null,
  sock: null,
};

export function You() {
  const life = useLife();
  const [draft, setDraft] = useState<Person>(life.person);
  const person = draft;
  const showHairColour = person.hair !== "none" || person.beard !== "none";

  const choose = (patch: Partial<Person>) => {
    const next = { ...person, ...patch, schema: 1 as const };
    setDraft(next);
    void life.savePerson(next);
  };

  return (
    <div className="you">
      <div className="you-preview">
        <Figure look={preview} caption="You" />
      </div>
      <div className="you-options">
        <p className="eyebrow">You</p>
        <Choice label="Skin">
          {SKINS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="you-swatch"
              style={{ background: item.color }}
              aria-label={item.label}
              aria-pressed={person.skin === item.id}
              onClick={() => choose({ skin: item.id })}
            />
          ))}
        </Choice>
        <Choice label="Hair">
          {HAIR.map((item) => (
            <Pill key={item.id} pressed={person.hair === item.id} onClick={() => choose({ hair: item.id })}>
              {item.label}
            </Pill>
          ))}
        </Choice>
        {showHairColour ? (
          <Choice label="Hair colour">
            {HAIR_COLOURS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="you-swatch"
                style={{ background: item.color }}
                aria-label={item.label}
                aria-pressed={person.hairColour === item.id}
                onClick={() => choose({ hairColour: item.id })}
              />
            ))}
          </Choice>
        ) : null}
        <Choice label="Facial hair">
          {BEARDS.map((item) => (
            <Pill key={item.id} pressed={person.beard === item.id} onClick={() => choose({ beard: item.id })}>
              {item.label}
            </Pill>
          ))}
        </Choice>
        <Choice label="Glasses">
          {GLASSES.map((item) => (
            <Pill key={item.id} pressed={person.glasses === item.id} onClick={() => choose({ glasses: item.id })}>
              {item.label}
            </Pill>
          ))}
        </Choice>
        <Choice label="Face">
          {FACES.map((item) => (
            <Pill key={item.id} pressed={person.face === item.id} onClick={() => choose({ face: item.id })}>
              {item.label}
            </Pill>
          ))}
        </Choice>
        <Choice label="Eyes">
          {EYES.map((item) => (
            <button
              key={item.id}
              type="button"
              className="you-swatch"
              style={{ background: item.color }}
              aria-label={item.label}
              aria-pressed={person.eyes === item.id}
              onClick={() => choose({ eyes: item.id })}
            />
          ))}
        </Choice>
        <Choice label="Shoulders">
          {BODIES.map((item) => (
            <Pill key={item.id} pressed={person.body === item.id} onClick={() => choose({ body: item.id })}>
              {item.label}
            </Pill>
          ))}
        </Choice>
      </div>
    </div>
  );
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="you-choice">
      <legend>{label}</legend>
      <div className="you-pills">{children}</div>
    </fieldset>
  );
}

function Pill({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="you-pill" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  );
}
