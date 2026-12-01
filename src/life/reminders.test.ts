import { describe, expect, it } from "vitest";
import { reminderLine, reminderText, shoppingShortcutUrl } from "./reminders";

describe("reminders", () => {
  it("formats a scaled line and skips an empty one", () => {
    expect(reminderLine(1.5, "kg", "chicken")).toBe("1 ½ kg chicken");
    expect(reminderLine(2, "", "onions")).toBe("2 onions");
    expect(reminderLine(null, "", "salt")).toBe("salt");
    expect(reminderText(["1.5 kg chicken", "  ", "2 onions"])).toBe("1.5 kg chicken\n2 onions");
  });

  it("builds the Add to Shopping shortcut link", () => {
    const url = shoppingShortcutUrl("1 kg flour\n2 eggs");
    expect(url.startsWith("shortcuts://run-shortcut?")).toBe(true);
    const params = new URL(url.replace("shortcuts://", "https://shortcuts.invalid/")).searchParams;
    expect(params.get("name")).toBe("Add to Shopping");
    expect(params.get("input")).toBe("text");
    expect(params.get("text")).toBe("1 kg flour\n2 eggs");
  });
});
