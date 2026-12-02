import { ColourWheel } from "./ColourWheel";

const NEUTRALS: Array<[string, string]> = [
  ["Black", "Herringbone trousers, Barbour, cardigan, tees, Vivos, beanie, No Problemo cap."],
  ["Navy", "Reiss coat, long, below the hip. Also the Vuori joggers and navy wide sweats. The teal beanie is not navy."],
  ["Blue", "Edwin jeans, tees, Columbia fleece, Passenger jumper."],
  ["Grey sweats", "Grey Uniqlo wide sweats. Not the work trousers."],
  ["Olive", "Uniqlo jersey barrel-leg trousers, shirt-collar cardigan, blouson."],
  ["Brown", "Uniqlo pleated barrel-leg trousers, sheepskin, boots. Chocolate loafers once they land."],
  ["Grey", "Grey Service Works, sometimes, at work. Grey wool jumper, often. Dark grey Uniqlo pleated wide trousers, off duty. Banana Republic Aiden trousers, charcoal with a navy fleck, work and smart casual."],
  ["White, cream, oatmeal", "Tees, Passenger fleece, off-white beanie, Next knitted jacket. Galaxy trainers on the way. At work, only occasionally."],
];

const POPS: Array<[string, string]> = [
  ["Orange", "Orange jumper, orange cap, orange socks."],
  ["Rust", "Carhartt fleece, rust-red socks."],
  ["Yellow", "Only the yellow in the blue Passenger knit. The jumper is the mustard one."],
  ["Green", "Green trousers as the main, or a green tee, cap, or mint sock as the pop."],
  ["Teal", "Beanie, turquoise socks, Paul Smith teal. A colour, not a navy neutral."],
  ["Red", "The Yankees logo, Paul Smith blue/red, burgundy socks. One red is enough."],
];

export function Guide({ theme }: { theme: "light" | "dark" }) {
  return (
    <div className="guide">
      <p className="eyebrow">The rules</p>
      <h2 className="step-title">Your colours</h2>
      <p className="lede">Neutrals first, then one pop. Neighbours on the wheel blend. Opposites get louder.</p>
      <ColourWheel theme={theme} />

      <ol className="rules">
        <li>
          <span>01</span>
          <h3>Trousers</h3>
          <p>The 60%. Service Works at work. Edwin jeans usually stay off duty, and can come to work sometimes. Green cords can do both.</p>
        </li>
        <li>
          <span>02</span>
          <h3>Top</h3>
          <p>The 30%. Tee, then a knit if you want one. A fleece or a jacket goes over the jumper, and a coat can go over that.</p>
        </li>
        <li>
          <span>03</span>
          <h3>One pop</h3>
          <p>The 10%. One of orange, yellow, mustard, rust, green, teal, or the Yankees red. Not two.</p>
        </li>
      </ol>

      <h3 className="guide-h">Neutrals</h3>
      <div className="tones">
        {NEUTRALS.map(([name, detail]) => (
          <div className="tone" key={name}>
            <p>{name}</p>
            <p>{detail}</p>
          </div>
        ))}
      </div>

      <h3 className="guide-h">Pops</h3>
      <div className="tones">
        {POPS.map(([name, detail]) => (
          <div className="tone" key={name}>
            <p>{name}</p>
            <p>{detail}</p>
          </div>
        ))}
      </div>

      <blockquote className="callout">
        Don’t stack the orange jumper, the rust fleece, and the orange cap. Same for yellow or mustard with the orange cap,
        and a green cap over green trousers. The Yankees red logo counts, so it stays away from yellow, mustard, orange, rust, and green.
      </blockquote>

      <h3 className="guide-h">Coats</h3>
      <p className="lede">
        The navy Reiss is long, below the hip. It suits work and the loafers, and it also looks right over the joggers and
        wide sweats. The Barbour and the sheepskin are waist-length coats. The olive Uniqlo blouson is a jacket, worn
        instead of a fleece, and it can sit under a coat.
      </p>

      <h3 className="guide-h">Shoes and socks</h3>
      <p className="lede">
        Thin socks with the chocolate loafers, toning with the trousers. Mocha or Americano when it’s dark. Milk or Vanilla
        with the white trainers, and the thick Latte ribs for casual days. Plain dark green M&S socks are everyday, and
        sit happily with the green cords. At work, stay darker. A bright or patterned sock is the pop, unless it’s the
        M&S triangle pairs, which are quiet enough to sit beside one.
      </p>

      <h3 className="guide-h">Worth adding</h3>
      <ul className="worth">
        <li>Camel or stone trousers.</li>
        <li>Navy Abercrombie full zip, L. Still in the Zalando bag, not ordered.</li>
      </ul>
      <p className="footnote">Updated 30 November 2026.</p>
    </div>
  );
}
