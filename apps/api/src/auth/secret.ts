import { base64url } from "jose";
import type { System } from "../system";

export function newSecret({ randomBytes }: System): string {
  return base64url.encode(randomBytes(32));
}

export async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return base64url.encode(new Uint8Array(digest));
}
