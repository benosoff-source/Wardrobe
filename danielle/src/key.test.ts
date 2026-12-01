import { describe, expect, it } from "vitest";
import { faultFromSignIn, faultText, keyPageUrl, ownerFromSpace } from "./key";

describe("Danielle's key link", () => {
  it("prefills the fields GitHub documents, and skips the repository", () => {
    const url = new URL(keyPageUrl("ada"));
    expect(url.origin + url.pathname).toBe("https://github.com/settings/personal-access-tokens/new");
    expect(url.searchParams.get("name")).toBe("Wardrobe");
    expect(url.searchParams.get("description")).toBe("For the clothes app on this phone");
    expect(url.searchParams.get("expires_in")).toBe("none");
    expect(url.searchParams.get("contents")).toBe("write");
    expect(url.searchParams.get("target_name")).toBe("ada");
    expect(url.searchParams.get("repositories")).toBeNull();
    expect(keyPageUrl()).not.toContain("target_name");
    expect(ownerFromSpace("Ada/my-clothes")).toBe("Ada");
  });

  it("gives one plain error for a typo, an expired key, write, or a missing space", () => {
    expect(faultFromSignIn(401, "Bad credentials", null)).toBe("typo");
    expect(faultFromSignIn(401, "This token expired", null)).toBe("expired");
    expect(faultFromSignIn(401, "Bad credentials", "2000-01-01 00:00:00 UTC", Date.parse("2026-01-01"))).toBe("expired");
    expect(faultFromSignIn(401, "Bad credentials", "2099-01-01 00:00:00 UTC", Date.parse("2026-01-01"))).toBe("typo");
    expect(faultText("typo", "my-clothes")).toBe("That key looks mistyped. Paste it again.");
    expect(faultText("expired", "my-clothes")).toBe("That key has expired. Tap Make my key and make a new one.");
    expect(faultText("write", "my-clothes")).toMatch(/Read and write/);
    expect(faultText("repo", "my-clothes")).toMatch(/Only select repositories/);
    expect(faultText("missing", "my-clothes")).toBe("You do not have a space named my-clothes yet.");
  });
});