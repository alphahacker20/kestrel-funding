import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { sign_token, verify_token, random_code } from "./crypto";
import type { User } from "@prisma/client";

export const TRADER_COOKIE = "kf_session";
export const ADMIN_COOKIE = "kf_admin";
const TRADER_TTL = 60 * 60 * 24 * 30; // 30 days
const ADMIN_TTL = 60 * 60 * 12; // 12 hours

function secret(): string {
  return process.env.AUTH_SECRET || "kestrel-dev-secret-change-me";
}

export interface TraderSession {
  uid: string;
  email: string;
  exp: number;
}

export interface AdminSession {
  uid: string;
  email: string;
  role: "admin";
  exp: number;
}

export async function create_trader_session(user: Pick<User, "id" | "email">): Promise<void> {
  const jar = await cookies();
  const token = sign_token({ uid: user.id, email: user.email }, secret(), TRADER_TTL);
  jar.set(TRADER_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TRADER_TTL,
  });
}

export async function create_admin_session(user: Pick<User, "id" | "email">): Promise<void> {
  const jar = await cookies();
  const token = sign_token({ uid: user.id, email: user.email, role: "admin" }, secret(), ADMIN_TTL);
  jar.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_TTL,
  });
}

export async function clear_trader_session(): Promise<void> {
  const jar = await cookies();
  jar.delete(TRADER_COOKIE);
}

export async function clear_admin_session(): Promise<void> {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
}

export async function get_trader_session(): Promise<TraderSession | null> {
  const jar = await cookies();
  const token = jar.get(TRADER_COOKIE)?.value;
  const payload = verify_token<TraderSession & { exp: number }>(token, secret());
  if (!payload || typeof payload.uid !== "string") return null;
  return { uid: payload.uid, email: payload.email, exp: payload.exp };
}

export async function get_admin_session(): Promise<AdminSession | null> {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  const payload = verify_token<AdminSession & { exp: number }>(token, secret());
  if (!payload || payload.role !== "admin") return null;
  return { uid: payload.uid, email: payload.email, role: "admin", exp: payload.exp };
}

export async function get_current_user(): Promise<User | null> {
  const session = await get_trader_session();
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.uid } });
  return user;
}

export async function require_user(): Promise<User> {
  const user = await get_current_user();
  if (!user) redirect("/login");
  return user;
}

export async function require_admin(): Promise<User> {
  const session = await get_admin_session();
  if (!session) redirect("/admin/login");
  const user = await prisma.user.findUnique({ where: { id: session.uid } });
  if (!user || user.role !== "admin") redirect("/admin/login");
  return user;
}

export async function require_admin_api(): Promise<User | null> {
  const session = await get_admin_session();
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.uid } });
  if (!user || user.role !== "admin") return null;
  return user;
}

/** Create a single-use magic-link token. */
export async function create_magic_token(email: string, purpose: "login" | "admin" = "login"): Promise<string> {
  const token = `${random_code(8, "abcdefghjkmnpqrstuvwxyz23456789")}${random_code(24, "abcdefghjkmnpqrstuvwxyz23456789")}`;
  await prisma.magicToken.create({
    data: {
      token,
      email: email.toLowerCase().trim(),
      purpose,
      expiresAt: new Date(Date.now() + 20 * 60 * 1000),
    },
  });
  return token;
}

export function site_url(path = ""): string {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || "https://kestrelfunding.com").replace(/\/$/, "");
  return `${base}${path}`;
}

export function auth_secret(): string {
  return secret();
}
