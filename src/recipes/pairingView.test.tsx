import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CoursePairing, WinePairingList } from "./WinePairing";
import type { ColourPairings, PairingWine } from "./pairing";

const barolo: PairingWine = {
  id: "barolo",
  name: "Example Barolo 2019",
  tier: "special",
  tierLabel: "Special · £80",
  note: "Firm tannins for the seared crust.",
};

function meal(red: PairingWine[] = [], white: PairingWine[] = [], prefer: "red" | "white" = "red", style = ""): ColourPairings {
  return {
    prefer,
    red: { wines: red, style },
    white: { wines: white, style: white.length ? "A white with some body" : "" },
  };
}

describe("wine pairing section", () => {
  it("lists the preferred colour and a switch", () => {
    const html = renderToStaticMarkup(<WinePairingList meal={meal([barolo], [], "red")} onOpen={() => undefined} />);
    expect(html).toContain(">Wine<");
    expect(html).toContain(">Red<");
    expect(html).toContain(">White<");
    expect(html).toContain("Example Barolo 2019");
    expect(html).toContain("Special · £80");
    expect(html).toContain('aria-pressed="true"');
    expect(html).not.toMatch(/suggest|tap to|no wine|nothing in the cellar|from your cellar/i);
  });

  it("shows only the style line when no bottle fits", () => {
    const html = renderToStaticMarkup(
      <WinePairingList meal={meal([], [], "red", "Full-bodied red, e.g. Barolo or Syrah")} onOpen={() => undefined} />,
    );
    expect(html).toContain("Full-bodied red, e.g. Barolo or Syrah");
    expect(html).not.toContain("pairing-hit");
  });

  it("shows the style, then everyday before special", () => {
    const house: PairingWine = {
      id: "house",
      name: "House claret 2019",
      tier: "everyday",
      tierLabel: "Everyday · £12",
      note: "A softer claret for a weeknight.",
    };
    const html = renderToStaticMarkup(
      <WinePairingList meal={meal([house, barolo], [], "red", "Full-bodied red, e.g. Barolo or Syrah")} onOpen={() => undefined} />,
    );
    expect(html.indexOf("pairing-style")).toBeLessThan(html.indexOf("pairing-hit"));
    expect(html.indexOf("House claret 2019")).toBeLessThan(html.indexOf("Example Barolo 2019"));
    expect(html).not.toMatch(/why it works|updated at|suggested/i);
  });

  it("makes a course wine a button for the preferred colour", () => {
    const html = renderToStaticMarkup(<CoursePairing meal={meal([barolo])} onOpen={() => undefined} />);
    expect(html).toContain('class="pairing-hit"');
    expect(html).toContain("Example Barolo 2019");
    expect(html).toContain(">Red<");
    expect(html).toContain(">White<");
  });
});
