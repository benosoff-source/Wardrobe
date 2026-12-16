import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CoursePairing, WinePairingList } from "./WinePairing";
import type { Pairing } from "./pairing";

const wines: Pairing = {
  wines: [{ id: "barolo", name: "Example Barolo", meta: "Red · Nebbiolo · Barolo" }],
  style: "",
  note: "",
};

describe("wine pairing section", () => {
  it("lists cellar bottles as buttons and nothing else", () => {
    const html = renderToStaticMarkup(<WinePairingList pairing={wines} onOpen={() => undefined} />);
    expect(html).toContain("Wine pairing");
    expect(html).toContain("Example Barolo");
    expect(html).toContain("Red · Nebbiolo · Barolo");
    expect(html).toContain('class="pairing-hit"');
    expect(html).not.toMatch(/suggest|tap to|no wine|nothing in the cellar|from your cellar/i);
  });

  it("shows only the style line when no bottle fits", () => {
    const html = renderToStaticMarkup(
      <WinePairingList pairing={{ wines: [], style: "Full-bodied red, e.g. Barolo or Syrah", note: "" }} onOpen={() => undefined} />,
    );
    expect(html).toContain("Full-bodied red, e.g. Barolo or Syrah");
    expect(html).not.toContain("pairing-hit");
    expect(html).not.toMatch(/suggest|no match|instead/i);
  });

  it("shows the written style, the note, and the bottles", () => {
    const html = renderToStaticMarkup(
      <WinePairingList
        pairing={{
          wines: [{ id: "barolo", name: "Example Barolo", meta: "Red · Nebbiolo · Barolo" }],
          style: "Full-bodied red, e.g. Barolo or Syrah",
          note: "The tannin meets the fat.",
        }}
        onOpen={() => undefined}
      />,
    );
    expect(html).toContain("Full-bodied red, e.g. Barolo or Syrah");
    expect(html).toContain("The tannin meets the fat.");
    expect(html).toContain("Example Barolo");
    expect(html.indexOf("pairing-style")).toBeLessThan(html.indexOf("pairing-note"));
    expect(html.indexOf("pairing-note")).toBeLessThan(html.indexOf("pairing-hit"));
    expect(html).not.toMatch(/why it works|updated at|suggested/i);
  });

  it("makes a course wine a button", () => {
    const html = renderToStaticMarkup(<CoursePairing pairing={wines} onOpen={() => undefined} />);
    expect(html).toContain('class="menu-wine"');
    expect(html).toContain("Example Barolo");
  });
});
