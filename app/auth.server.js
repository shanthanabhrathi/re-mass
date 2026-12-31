import crypto from "node:crypto";
import { createCookieSessionStorage, redirect } from "react-router";
import db from "./db.server";
import { authenticate, unauthenticated } from "./shopify.server";

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  process.env.SHOPIFY_API_SECRET ||
  "remass-dev-session-secret";

const sessionStorage = createCookieSessionStorage({
  cookie: {
    name: "remass_user_session",
    httpOnly: true,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secrets: [SESSION_SECRET],
    sameSite: "lax",
    secure: false,
  },
});

function getCookieOptions(request) {
  const url = new URL(request.url);
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const isHttps =
    url.protocol === "https:" ||
    forwardedProto === "https" ||
    process.env.NODE_ENV === "production";

  return {
    sameSite: isHttps ? "none" : "lax",
    secure: isHttps,
  };
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const keyBuffer = Buffer.from(key, "hex");
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derivedBuffer.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
}

export function safeRedirect(to, defaultRedirect = "/app/upsell") {
  if (!to || typeof to !== "string") return defaultRedirect;
  if (!to.startsWith("/") || to.startsWith("//")) return defaultRedirect;
  return to;
}

export async function getUserSession(request) {
  return sessionStorage.getSession(request.headers.get("Cookie"));
}

export async function getUserId(request) {
  const session = await getUserSession(request);
  const userId = session.get("userId");
  return typeof userId === "number" ? userId : null;
}

export async function getCurrentUser(request) {
  const userId = await getUserId(request);
  if (!userId) return null;

  return db.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true },
  });
}

export async function requireUser(request) {
  const user = await getCurrentUser(request);
  if (!user) {
    const url = new URL(request.url);
    const redirectTo = `${url.pathname}${url.search}`;
    const searchParams = new URLSearchParams([["redirectTo", redirectTo]]);
    throw redirect(`/login?${searchParams.toString()}`);
  }
  return user;
}

export async function createUserSession(request, userId, redirectTo) {
  const session = await getUserSession(request);
  session.set("userId", userId);

  return redirect(safeRedirect(redirectTo), {
    headers: {
      "Set-Cookie": await sessionStorage.commitSession(
        session,
        getCookieOptions(request),
      ),
    },
  });
}

export async function logoutUser(request, redirectTo = "/login") {
  const session = await getUserSession(request);

  return redirect(safeRedirect(redirectTo, "/login"), {
    headers: {
      "Set-Cookie": await sessionStorage.destroySession(
        session,
        getCookieOptions(request),
      ),
    },
  });
}

export async function requireAppContext(request) {
  const user = await requireUser(request);
  const url = new URL(request.url);
  const shopParam = url.searchParams.get("shop");
  const isShopifyEmbedded =
    url.searchParams.get("embedded") === "1" ||
    Boolean(url.searchParams.get("id_token")) ||
    Boolean(url.searchParams.get("hmac"));

  if (isShopifyEmbedded) {
    const auth = await authenticate.admin(request);
    return { user, admin: auth.admin, session: auth.session };
  }

  const offlineSession = await db.session.findFirst({
    where: {
      isOnline: false,
      ...(shopParam ? { shop: shopParam } : {}),
    },
    orderBy: { id: "desc" },
  });

  if (offlineSession) {
    try {
      const { admin, session } = await unauthenticated.admin(offlineSession.shop);
      return { user, admin, session };
    } catch {
      return { user, admin: null, session: null };
    }
  }

  return { user, admin: null, session: null };
}
