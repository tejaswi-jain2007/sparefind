import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import { UserRole, OrgType } from "@sparefind/db";

export const ACCESS_COOKIE = "sf_access_token";
export const REFRESH_COOKIE = "sf_refresh_token";

export interface SessionPayload {
  userId?: string;
  organizationId?: string;
  role?: UserRole;
  orgType?: OrgType;
  phone: string;
  needsOnboarding?: boolean;
}

const ADMIN_ROLES: ReadonlySet<UserRole> = new Set([
  UserRole.SUPER_ADMIN,
  UserRole.OPS,
  UserRole.SALES,
  UserRole.ADMIN,
]);

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ?? "dev-jwt-secret-change-in-production";
  return new TextEncoder().encode(secret);
}

export async function signAccessToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(getJwtSecret());
}

export async function signRefreshToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload, tokenType: "refresh" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifyToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (typeof payload.phone !== "string") return null;
    return {
      userId: typeof payload.userId === "string" ? payload.userId : undefined,
      organizationId:
        typeof payload.organizationId === "string"
          ? payload.organizationId
          : undefined,
      role: payload.role as UserRole | undefined,
      orgType: payload.orgType as OrgType | undefined,
      phone: payload.phone,
      needsOnboarding: Boolean(payload.needsOnboarding),
    };
  } catch {
    return null;
  }
}

export async function getSession(req?: Request): Promise<SessionPayload | null> {
  if (req) {
    const authHeader = req.headers.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      const verified = await verifyToken(token);
      if (verified) return verified;
    }
  }

  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;
  if (accessToken) {
    const verified = await verifyToken(accessToken);
    if (verified) return verified;
  }

  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    return verifyToken(refreshToken);
  }

  return null;
}

export function isAdminRole(role?: UserRole): boolean {
  return role !== undefined && ADMIN_ROLES.has(role);
}

export async function attachAuthCookies(
  res: NextResponse,
  payload: SessionPayload
): Promise<{ accessToken: string; refreshToken: string }> {
  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken(payload),
    signRefreshToken(payload),
  ]);

  const isProd = process.env.NODE_ENV === "production";
  res.cookies.set(ACCESS_COOKIE, accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 60 * 15,
  });
  res.cookies.set(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return { accessToken, refreshToken };
}
