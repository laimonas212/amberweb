import { db } from "../../db/index";
import { providers, clients, services } from "../../db/schema";

const COOKIE = "amber_business_session";
const SESSION_SECONDS = 60 * 60 * 12;
const encoder = new TextEncoder();

function json(data: unknown, status = 200, extra: HeadersInit = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

function base64url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromBase64url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function sign(value: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value))));
}

async function equalSecret(a: string, b: string) {
  const [left, right] = await Promise.all([crypto.subtle.digest("SHA-256", encoder.encode(a)), crypto.subtle.digest("SHA-256", encoder.encode(b))]);
  const x = new Uint8Array(left), y = new Uint8Array(right);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

async function createSession(secret: string) {
  const payload = base64url(encoder.encode(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })));
  return payload + "." + await sign(payload, secret);
}

async function validSession(request: Request, secret: string) {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(COOKIE + "="));
  if (!match) return false;
  const token = decodeURIComponent(match.slice(COOKIE.length + 1));
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return false;
  if (!(await equalSecret(signature, await sign(payload, secret)))) return false;
  try {
    const data = JSON.parse(new TextDecoder().decode(fromBase64url(payload)));
    return Number.isInteger(data.exp) && data.exp > Math.floor(Date.now() / 1000);
  } catch { return false; }
}

function cookie(value: string, maxAge: number) {
  return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

function text(value: unknown, max = 250) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max ? value.trim() : null;
}

export default async (request: Request) => {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "allow": "GET, POST, OPTIONS" } });
  if (request.method !== "GET" && request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const password = process.env.AMBER_BUSINESS_PASSWORD;
  const sessionSecret = process.env.AMBER_BUSINESS_SESSION_SECRET;
  if (!password || password.length < 12 || !sessionSecret || sessionSecret.length < 32) {
    return json({ error: "Amber Business dar neparuoštas: Netlify aplinkoje reikia nustatyti AMBER_BUSINESS_PASSWORD (min. 12 simbolių) ir AMBER_BUSINESS_SESSION_SECRET (min. 32 simboliai)." }, 503);
  }

  const action = url.searchParams.get("action");
  if (request.method === "POST" && action === "login") {
    let body: any;
    try { body = await request.json(); } catch { return json({ error: "Neteisingas JSON." }, 400); }
    if (typeof body.password !== "string" || !(await equalSecret(body.password, password))) return json({ error: "Neteisingas slaptažodis." }, 401);
    const token = await createSession(sessionSecret);
    return json({ authenticated: true }, 200, { "set-cookie": cookie(token, SESSION_SECONDS) });
  }

  if (request.method === "POST" && action === "logout") {
    return json({ authenticated: false }, 200, { "set-cookie": cookie("", 0) });
  }

  if (!(await validSession(request, sessionSecret))) return json({ error: "Reikia prisijungti." }, 401);
  if (action === "me") return json({ authenticated: true });

  const resource = url.searchParams.get("resource");
  if (!resource || !["providers", "clients", "services"].includes(resource)) return json({ error: "Nežinomas API resursas." }, 404);

  if (request.method === "GET") {
    if (resource === "providers") return json(await db.select().from(providers).orderBy(providers.name));
    if (resource === "clients") return json(await db.select().from(clients).orderBy(clients.name));
    return json(await db.select().from(services).orderBy(services.name));
  }

  let body: any;
  try { body = await request.json(); } catch { return json({ error: "Neteisingas JSON." }, 400); }

  try {
    if (resource === "providers") {
      const name = text(body.name, 160), invoicePrefix = text(body.invoicePrefix, 32);
      if (!name || !invoicePrefix) return json({ error: "Reikia pavadinimo ir sąskaitų prefikso." }, 400);
      const [created] = await db.insert(providers).values({
        name, invoicePrefix, businessName: text(body.businessName, 200), businessCode: text(body.businessCode, 40),
        vatCode: text(body.vatCode, 40), activityType: text(body.activityType, 120), address: text(body.address, 300),
        email: text(body.email, 254), phone: text(body.phone, 60), bankName: text(body.bankName, 120),
        bankAccount: text(body.bankAccount, 80), logoUrl: text(body.logoUrl, 1000),
      }).returning();
      return json(created, 201);
    }
    if (resource === "clients") {
      const name = text(body.name, 200);
      if (!name || !["individual", "company"].includes(body.clientType)) return json({ error: "Nurodyk kliento vardą ir tipą." }, 400);
      const [created] = await db.insert(clients).values({
        name, clientType: body.clientType, businessCode: text(body.businessCode, 40), vatCode: text(body.vatCode, 40),
        address: text(body.address, 300), email: text(body.email, 254), phone: text(body.phone, 60), notes: text(body.notes, 2000),
      }).returning();
      return json(created, 201);
    }
    const name = text(body.name, 200), defaultUnit = text(body.defaultUnit, 40);
    if (!name || !defaultUnit) return json({ error: "Reikia paslaugos pavadinimo ir matavimo vieneto." }, 400);
    const price = String(body.defaultPrice ?? "0"), quantity = String(body.defaultQuantity ?? "1"), vat = String(body.defaultVatRate ?? "0");
    if (!/^\d+(\.\d{1,4})?$/.test(price) || !/^\d+(\.\d{1,4})?$/.test(quantity) || !/^\d+(\.\d{1,4})?$/.test(vat) || Number(quantity) <= 0 || Number(vat) > 100) {
      return json({ error: "Netinkama kaina, kiekis arba PVM tarifas." }, 400);
    }
    const [created] = await db.insert(services).values({
      name, defaultUnit, defaultPrice: price, defaultQuantity: quantity, defaultVatRate: vat,
      description: text(body.description, 1000),
    }).returning();
    return json(created, 201);
  } catch (error) {
    console.error("Amber Business API error", error);
    return json({ error: "Nepavyko išsaugoti įrašo. Patikrink duomenis ir bandyk dar kartą." }, 400);
  }
};
