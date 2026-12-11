import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "businessos_session";
const DEFAULT_MAX_AGE_SECONDS = 60 * 60 * 24; // 24 hours
const REMEMBER_ME_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface SessionPayload {
  sub: string;
  email: string;
  username?: string | null;
  fullName: string;
  isSuperAdmin: boolean;
}

function getSigningSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET || process.env.AUTH_SECRET;
  if (secret && secret.length >= 16) {
    return new TextEncoder().encode(secret);
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SESSION_SECRET (or AUTH_SECRET) environment variable must be set (min 16 chars) in production."
    );
  }
  return new TextEncoder().encode("dev-businessos-fallback-secret-32chars");
}

export async function createSessionToken(
  payload: SessionPayload,
  keepSignedIn = false
): Promise<{ token: string; maxAge: number }> {
  const maxAge = keepSignedIn ? REMEMBER_ME_MAX_AGE_SECONDS : DEFAULT_MAX_AGE_SECONDS;
  const token = await new SignJWT({
    email: payload.email,
    username: payload.username ?? null,
    fullName: payload.fullName,
    isSuperAdmin: payload.isSuperAdmin,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${maxAge}s`)
    .sign(getSigningSecret());

  return { token, maxAge };
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSigningSecret(), {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.fullName !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      username: typeof payload.username === "string" ? payload.username : null,
      fullName: payload.fullName,
      isSuperAdmin: Boolean(payload.isSuperAdmin),
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(
  payload: SessionPayload,
  keepSignedIn = false
): Promise<void> {
  const { token, maxAge } = await createSessionToken(payload, keepSignedIn);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }
  return verifySessionToken(token);
}
