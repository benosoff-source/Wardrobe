import { SHOES, SOCKS, TEES, TROUSERS } from "../data/wardrobe";
import { DEFAULT_PERSON, type Person } from "../logic/person";
import { Figure } from "./Figure";
import type { FigureLook } from "./figureLook";

const plainLook: FigureLook = {
  trousers: TROUSERS.find((item) => item.id === "edwin-jeans") ?? TROUSERS[0],
  tee: TEES.find((item) => item.id === "tee-white") ?? TEES[0],
  knit: null,
  fleece: null,
  coat: null,
  hat: null,
  shoe: SHOES.find((item) => item.id === "shoes-vivos") ?? SHOES[0],
  sock: SOCKS.find((item) => item.id === "sock-ms-navy") ?? null,
};

const curlsLook: FigureLook = {
  trousers: TROUSERS.find((item) => item.id === "black-herringbone") ?? TROUSERS[0],
  tee: TEES.find((item) => item.id === "tee-blue") ?? TEES[0],
  knit: null,
  fleece: null,
  coat: null,
  hat: null,
  shoe: SHOES.find((item) => item.id === "shoes-vivos") ?? SHOES[0],
  sock: SOCKS.find((item) => item.id === "sock-ms-thick-black") ?? null,
};

const curls: Person = {
  ...DEFAULT_PERSON,
  skin: "deep",
  hair: "curls",
  hairColour: "brown",
  eyes: "blue",
  glasses: "round",
  face: "round",
  body: "broad",
};

const plain: Person = { ...DEFAULT_PERSON, glasses: "round" };

const cells = [
  ["plain front", plain, plainLook, 0],
  ["plain side", plain, plainLook, Math.PI / 2],
  ["plain back", plain, plainLook, Math.PI],
  ["curls front", curls, curlsLook, 0],
  ["curls side", curls, curlsLook, Math.PI / 2],
  ["curls back", curls, curlsLook, Math.PI],
] as const;

export function FigureBoard() {
  return (
    <div data-figure-board style={{ background: "#f3efe6", width: "max-content" }}>
      <div style={{ display: "flex", gap: 18, padding: 24 }}>
        {cells.map(([label, person, look, turn]) => (
          <div key={label} style={{ width: 220 }}>
            <p style={{ margin: "0 0 8px", textAlign: "center", font: "600 14px sans-serif", color: "#3a342c" }}>{label}</p>
            <Figure look={look} person={person} turn={turn} caption={label} />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 24, padding: "0 24px 24px" }}>
        {(
          [
            ["plain side close-up", plain, plainLook],
            ["curls side close-up", curls, curlsLook],
          ] as const
        ).map(([label, person, look]) => (
          <div key={label}>
            <p style={{ margin: "0 0 8px", textAlign: "center", font: "600 14px sans-serif", color: "#3a342c" }}>{label}</p>
            <div style={{ width: 520, height: 560, overflow: "hidden", background: "#f3efe6" }}>
              <div style={{ width: 780, marginLeft: -130, marginTop: -30 }}>
                <Figure look={look} person={person} turn={Math.PI / 2} caption={label} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
