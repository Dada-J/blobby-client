import { JwtClaims } from "../models/jwt-claims.model";

export function decodeJwtClaims<T extends Record<string, unknown> = JwtClaims>(
  accessToken: string
): T | null {
  try {
    const parts = accessToken.split('.');
    if (parts.length !== 3) {
      return null;
    }

    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');

    const binaryString = atob(padded);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const jsonPayload = new TextDecoder().decode(bytes);
    return JSON.parse(jsonPayload) as T;
  } catch {
    return null;
  }
}