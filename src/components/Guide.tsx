import { ColourWheel } from "./ColourWheel";

const NEUTRALS: Array<[string, string]> = [
  ["Black", "Herringbone trousers, Barbour, cardigan, tees, Vivos, beanie, No Problemo cap."],
  ["Navy", "Reiss coat, long, below the hip. Also the Vuori joggers, navy wide sweats, and the skipper polo. The teal beanie is not navy."],
  ["Blue", "Edwin fitted jeans, Edwin wide jeans, Edwin wide light jeans, the oxford shirts, tees, Columbia fleece, Passenger jumper."],
  ["Grey sweats", "Grey Uniqlo wide sweats. Not the work trousers."],
  ["Olive", "Uniqlo jersey barrel-leg trousers, shirt-collar cardigan, blouson."],
  ["Brown", "Uniqlo pleated barrel-leg trousers, the checked flannel shirt, sheepskin, boots, chocolate loafers."],
  ["Grey", "Grey Service Works, sometimes, at work. Grey wool jumper, often. Dark grey Uniqlo pleated wide trousers, off duty. Banana Republic Aiden trousers, flecked charcoal, work and smart casual."],
  ["White, cream, oatmeal", "Tees, the natural barrel-legs, Passenger fleece, off-white beanie, Next knitted jacket, Galaxy trainers. At work, only occasionally."],
];

const POPS: Array<[string, string]> = [
  ["Orange", "Orange jumper, orange cap, orange socks."],
  ["Rust", "Carhartt fleece, rust-red socks."],
  ["Yellow", "Mustard jumper, and the gold fatigue overshirt. Also the yellow in the blue Passenger knit."],
  ["Green", "Green and olive are one accent: trousers, tee, cap, cardigan, blouson."],
  ["Teal", "Beanie, turquoise socks, Paul Smith teal. A colour, not a navy neutral."],
  ["Red", "The Yankees logo, Paul Smith blue/red, burgundy socks. One red is enough."],
];

export function Guide({ theme }: { theme: "light" | "dark" }) {
  return (
    <div className="guide">
      <p className="eyebrow">The rules</p>
      <h2 className="step-title">Your colours</h2>
      <p className="lede">Most of the outfit in one colour. A second colour, then a smaller third, such as a cap.</p>
      <ColourWheel theme={theme} />

      <ol className="rules">
        <li>
          <span>01</span>
          <h3>Trousers</h3>
          <p>The 60%. Service Works at work. Edwin fitted and dark wide jeans usually stay off duty, and can come to work sometimes. The light wide pair stays off duty. Green cords can do both.</p>
        </li>
        <li>
          <span>02</span>
          <h3>Top</h3>
          <p>The 30%. Tee, then a knit if you want one. A fleece or a jacket goes over the jumper, and a coat can go over that.</p>
        </li>
        <li>
          <span>03</span>
          <h3>Further colours</h3>
          <p>
            Pieces in the main colour are free. Green and olive count as that colour. Two other families can join. On navy,
            denim, grey, black, cream, or brown, only one of those may be a strong colour.
          </p>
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
        Dark green cords, a green tee, and the cream fleece can take an orange cap or the Yankees cap. Blue jeans with a green
        tee and a green check still leave the orange cap off. The Yankees red logo counts as red.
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
      <p className="footnote">Updated 4 December 2026.</p>
    </div>
  );
}
