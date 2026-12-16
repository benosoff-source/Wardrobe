import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CoursePairing, WinePairingList } from "./WinePairing";
import type { Pairing } from "./pairing";

const wines: Pairing = {
  wines: [
    {
      id: "barolo",
      name: "Example Barolo 2019",
      tier: "special",
      tierLabel: "Special · £80",
      note: "Firm tannins for the seared crust.",
    },
  ],
  style: "",
};

describe("wine pairing section", () => {
  it("lists cellar bottles as buttons and nothing else", () => {
    const html = renderToStaticMarkup(<WinePairingList pairing={wines} onOpen={() => undefined} />);
    expect(html).toContain(">Wine<");
    expect(html).toContain("Example Barolo 2019");
    expect(html).toContain("Special · £80");
    expect(html).toContain("Firm tannins for the seared crust.");
    expect(html).toContain('class="pairing-hit"');
    expect(html).not.toMatch(/suggest|tap to|no wine|nothing in the cellar|from your cellar/i);
  });

  it("shows only the style line when no bottle fits", () => {
    const html = renderToStaticMarkup(
      <WinePairingList pairing={{ wines: [], style: "Full-bodied red, e.g. Barolo or Syrah" }} onOpen={() => undefined} />,
    );
    expect(html).toContain("Full-bodied red, e.g. Barolo or Syrah");
    expect(html).not.toContain("pairing-hit");
    expect(html).not.toMatch(/suggest|no match|instead/i);
  });

  it("shows the written style, the note, and the bottles", () => {
    const html = renderToStaticMarkup(
      <WinePairingList
        pairing={{
          wines: [
            {
              id: "house",
              name: "House claret 2019",
              tier: "everyday",
              tierLabel: "Everyday · £12",
              note: "A softer claret for a weeknight.",
            },
            {
              id: "barolo",
              name: "Example Barolo 2019",
              tier: "special",
              tierLabel: "Special · £80",
              note: "Firm tannins for the seared crust.",
            },
          ],
          style: "Full-bodied red, e.g. Barolo or Syrah",
        }}
        onOpen={() => undefined}
      />,
    );
    expect(html).toContain("Full-bodied red, e.g. Barolo or Syrah");
    expect(html).toContain("House claret 2019");
    expect(html).toContain("Everyday · £12");
    expect(html).toContain("Example Barolo 2019");
    expect(html.indexOf("pairing-style")).toBeLessThan(html.indexOf("pairing-hit"));
    expect(html.indexOf("House claret 2019")).toBeLessThan(html.indexOf("Example Barolo 2019"));
    expect(html).not.toMatch(/why it works|updated at|suggested/i);
  });

  it("makes a course wine a button", () => {
    const html = renderToStaticMarkup(<CoursePairing pairing={wines} onOpen={() => undefined} />);
    expect(html).toContain('class="pairing-hit"');
    expect(html).toContain("Example Barolo 2019");
    expect(html).toContain("Special · £80");
  });
});
