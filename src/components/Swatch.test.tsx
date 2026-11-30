import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SHOES, SOCKS, TROUSERS } from "../data/wardrobe";
import { Swatch } from "./Swatch";

describe("swatch paint", () => {
  it("paints near-black as an SVG fill, with the label in HTML", () => {
    const html = renderToStaticMarkup(<Swatch item={TROUSERS[0]} labeled />);
    expect(html).toContain('fill="#111111"');
    expect(html).not.toMatch(/background-color/i);
    expect(html).not.toContain("clipPath");
    expect(html).not.toContain("invert");
    expect(html).toContain("only light");
    expect(html).toContain("forced-color-adjust");
    expect(html).toContain("<span");
    expect(html).toContain("Black");
    expect(html.indexOf("<svg")).toBeLessThan(html.indexOf("<span"));
  });

  it("keeps navy, chocolate, and the black socks on SVG fills", () => {
    const navy = TROUSERS.find((item) => item.id === "navy-sweat-wides")!;
    const chocolate = SHOES.find((item) => item.id === "shoes-brisbane")!;
    const thick = SOCKS.find((item) => item.id === "sock-ms-thick-black")!;
    const americano = SOCKS.find((item) => item.id === "sock-americano")!;
    for (const item of [navy, chocolate, thick, americano]) {
      const html = renderToStaticMarkup(<Swatch item={item} labeled />);
      expect(html, item.id).toContain(`fill="${item.color}"`);
      expect(html, item.id).not.toMatch(/background-color/i);
      expect(html, item.id).not.toContain("clipPath");
    }
  });
});
