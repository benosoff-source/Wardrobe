/** Fine-grained token link. See GitHub's "Pre-filling fine-grained personal access token details". */

const KEY_PAGE = "https://github.com/settings/personal-access-tokens/new";

export type KeyFault = "typo" | "expired" | "write" | "repo" | "missing" | "name";

export function ownerFromSpace(value: string): string | undefined {
  const owner = value.trim().replace(/^https:\/\/github\.com\//, "").split("/")[0]?.trim();
  if (!owner || !/^[\w.-]+$/.test(owner)) return undefined;
  return owner;
}

/** Params GitHub documents: name, description, target_name, expires_in, and contents. */
export function keyPageUrl(owner?: string): string {
  const params = new URLSearchParams({
    name: "Wardrobe",
    description: "For the clothes app on this phone",
    expires_in: "none",
    contents: "write",
  });
  if (owner && /^[\w.-]+$/.test(owner)) params.set("target_name", owner);
  return `${KEY_PAGE}?${params.toString()}`;
}

export function faultFromSignIn(status: number, message: string, expirationHeader: string | null, now = Date.now()): KeyFault | null {
  if (status !== 401) return null;
  if (/expired/i.test(message)) return "expired";
  if (expirationHeader) {
    const when = Date.parse(expirationHeader);
    if (!Number.isNaN(when) && when <= now) return "expired";
  }
  return "typo";
}

export function faultText(fault: KeyFault, spaceName: string): string {
  if (fault === "typo") return "That key looks mistyped. Paste it again.";
  if (fault === "expired") return "That key has expired. Tap Make my key and make a new one.";
  if (fault === "write") return "This key cannot save clothes. Set Contents to Read and write, then make a new key.";
  if (fault === "repo") return `This key cannot see that space. Choose Only select repositories, then ${spaceName}.`;
  if (fault === "missing") return `You do not have a space named ${spaceName} yet.`;
  return "Type your space as your-name/my-clothes.";
}
