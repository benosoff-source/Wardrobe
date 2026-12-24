import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PlanStep } from "./PlanStep";

const long = "Lemon tart: blind bake the pastry, then pour in the filling and bake until the custard just sets.";

function step(text: string, recipeId: string | null) {
  return renderToStaticMarkup(
    <PlanStep
      task={{ id: "task-1", time: "09:00", text, done: false }}
      recipeId={recipeId}
      onToggle={() => undefined}
      onText={() => undefined}
      onOpen={() => undefined}
    />,
  );
}

describe("plan step row", () => {
  it("makes a linked step a button and keeps the full text", () => {
    const html = step(long, "lemon-tart");
    expect(html).toContain('class="plan-step-open"');
    expect(html).toContain(long);
    expect(html).toContain("09:00");
    expect(html).toContain('type="checkbox"');
    expect(html).toContain(`aria-label="Edit ${long}"`);
    expect(html).not.toContain("inline-edit");
    expect(html.indexOf('type="checkbox"')).toBeLessThan(html.indexOf("plan-step-open"));
    expect(html.indexOf("plan-step-open")).toBeLessThan(html.indexOf("plan-step-edit"));
  });

  it("marks an arrival step without changing a serving step", () => {
    const arrival = renderToStaticMarkup(
      <PlanStep
        task={{ id: "task-1", time: "12:00", text: "Pastry bites", done: false, anchor: "arrival" }}
        recipeId={null}
        onToggle={() => undefined}
        onText={() => undefined}
        onOpen={() => undefined}
      />,
    );
    expect(arrival).toContain("12:00");
    expect(arrival).toContain("Arrival");
    expect(step(long, "lemon-tart")).not.toContain("Arrival");
  });

  it("renders a step with no recipe as text, not a button that opens", () => {
    const text = "Lay the table (no recipe)";
    const html = step(text, null);
    expect(html).not.toContain("plan-step-open");
    expect(html).not.toContain("plan-step-chevron");
    expect(html).toContain(`class="plan-step-static"`);
    expect(html).toContain(text);
    expect(html).toContain('type="checkbox"');
    expect(html).toContain(`aria-label="Edit ${text}"`);
  });
});
