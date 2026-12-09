import { PHOTO_SLOTS, type Brand } from "../shared/catalog";
import { autoChecks, type Check } from "../shared/checks";
import { synthesize, type Report } from "../shared/report";
import { buildRequest, callClaude, toVisual, type ModelOutput } from "./analyze";
import { mockOutput } from "./mock";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  ANTHROPIC_API_KEY?: string;
  MODEL?: string;
  MOCK?: string;
  PER_IP_DAILY?: string;
  MAX_DAILY_ANALYSES?: string;
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

const SECURITY: Record<string, string> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(self), geolocation=()",
};

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    let res: Response;
    try {
      if (url.pathname === "/api/analyze" && req.method === "POST") res = await analyze(req, env, url);
      else if (url.pathname.startsWith("/api/reports/") && req.method === "GET") res = await getReport(env, url.pathname.split("/").pop()!);
      else if (url.pathname === "/api/status") res = json({ ready: !!env.ANTHROPIC_API_KEY || env.MOCK === "1", mock: !env.ANTHROPIC_API_KEY && env.MOCK === "1" });
      else if (url.pathname.startsWith("/api/")) res = json({ error: "Adresse inconnue." }, 404);
      else res = await env.ASSETS.fetch(req);
    } catch (e) {
      console.error(e);
      res = json({ error: "Erreur interne, réessayez dans un instant." }, 500);
    }
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(SECURITY)) out.headers.set(k, v);
    return out;
  },
} satisfies ExportedHandler<Env>;

const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const MAX_PHOTO_CHARS = 2_200_000; // ~1,6 Mo d'image : les photos sont réduites dans le navigateur

async function analyze(req: Request, env: Env, url: URL): Promise<Response> {
  const origin = req.headers.get("origin");
  if (origin && origin !== url.origin) return json({ error: "Origine refusée." }, 403);

  let body: { brand?: string; photos?: Record<string, string> };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Requête illisible." }, 400);
  }
  const brand = body.brand === "nike" || body.brand === "adidas" ? (body.brand as Brand) : null;
  if (!brand) return json({ error: "Choisissez la marque de la paire." }, 400);

  const photos: Record<string, { mediaType: string; data: string }> = {};
  for (const slot of PHOTO_SLOTS) {
    const v = body.photos?.[slot.id];
    if (!v) continue;
    if (typeof v !== "string" || v.length > MAX_PHOTO_CHARS) return json({ error: `La photo « ${slot.label} » est trop lourde.` }, 413);
    const m = v.match(DATA_URL);
    if (!m) return json({ error: `La photo « ${slot.label} » n'est pas une image valide.` }, 400);
    photos[slot.id] = { mediaType: m[1], data: m[2] };
  }
  const missing = PHOTO_SLOTS.filter((s) => s.required && !photos[s.id]);
  if (missing.length) return json({ error: `Photo obligatoire manquante : ${missing.map((s) => s.label.toLowerCase()).join(", ")}.` }, 400);

  const mock = !env.ANTHROPIC_API_KEY && env.MOCK === "1";
  if (!env.ANTHROPIC_API_KEY && !mock) return json({ error: "Le service d'analyse n'est pas encore configuré." }, 503);

  // Quotas : protègent le budget d'API (par connexion et au total, par jour).
  const quota = await consumeQuota(env, req);
  if (quota) return json({ error: quota }, 429);

  const provided = Object.keys(photos);
  const model = env.MODEL || "claude-sonnet-5-5";
  let out: ModelOutput;
  try {
    out = mock ? mockOutput(brand, provided) : await callClaude(env.ANTHROPIC_API_KEY!, buildRequest(brand, photos, model));
  } catch (e) {
    const msg = (e as Error).message === "SURCHARGE" ? "Le service d'analyse est très sollicité. Réessayez dans une minute." : "L'analyse n'a pas pu aboutir. Réessayez dans un instant.";
    return json({ error: msg }, 502);
  }

  const auto: Check[] = autoChecks(brand, out.tag, out.box, out.tag2);
  if (out.brand_seen !== brand && out.brand_seen !== "inconnu") {
    auto.unshift({ id: "brand", label: "Marque", status: "doute", detail: `Vous avez choisi ${brand === "nike" ? "Nike" : "Adidas"}, mais les photos semblent montrer ${out.brand_seen === "autre" ? "une autre marque" : out.brand_seen === "nike" ? "une Nike" : "une Adidas"}.` });
  }
  const partial = {
    createdAt: Date.now(),
    brand,
    slots: provided,
    identification: out.identification,
    labels: { tag: out.tag, box: out.box, tag2: out.tag2 },
    auto,
    visual: toVisual(brand, out, provided),
    quality: out.quality.filter((q) => provided.includes(q.slot)),
    model: mock ? "simulation" : model,
  };
  const report: Report = { ...partial, ...synthesize(partial) };

  // Le rapport est conservé 90 jours pour pouvoir être partagé. Les photos, elles, ne sont pas conservées.
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO reports (id, created_at, data) VALUES (?, ?, ?)").bind(id, report.createdAt, JSON.stringify(report)),
    env.DB.prepare("DELETE FROM reports WHERE created_at < ?").bind(Date.now() - 90 * 86400_000),
  ]);
  return json({ ...report, id });
}

async function getReport(env: Env, id: string): Promise<Response> {
  if (!/^[a-f0-9]{16}$/.test(id)) return json({ error: "Rapport introuvable." }, 404);
  const row = await env.DB.prepare("SELECT data FROM reports WHERE id = ?").bind(id).first<{ data: string }>();
  if (!row) return json({ error: "Ce rapport n'existe pas ou a expiré (90 jours)." }, 404);
  return json({ ...JSON.parse(row.data), id });
}

async function consumeQuota(env: Env, req: Request): Promise<string | null> {
  const day = new Date().toISOString().slice(0, 10);
  const ip = req.headers.get("cf-connecting-ip") ?? "local";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${day}|${ip}`));
  const key = [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
  const perIp = Number(env.PER_IP_DAILY ?? 6);
  const total = Number(env.MAX_DAILY_ANALYSES ?? 200);
  const rows = await env.DB.batch([
    env.DB.prepare("SELECT count FROM usage WHERE day = ? AND key = ?").bind(day, key),
    env.DB.prepare("SELECT count FROM usage WHERE day = ? AND key = '*'").bind(day),
  ]);
  const mine = (rows[0].results[0] as { count: number } | undefined)?.count ?? 0;
  const all = (rows[1].results[0] as { count: number } | undefined)?.count ?? 0;
  if (mine >= perIp) return `Vous avez atteint la limite de ${perIp} analyses par jour. Revenez demain.`;
  if (all >= total) return "Le service a atteint son nombre d'analyses du jour. Revenez demain.";
  await env.DB.batch([
    env.DB.prepare("INSERT INTO usage (day, key, count) VALUES (?, ?, 1) ON CONFLICT(day, key) DO UPDATE SET count = count + 1").bind(day, key),
    env.DB.prepare("INSERT INTO usage (day, key, count) VALUES (?, '*', 1) ON CONFLICT(day, key) DO UPDATE SET count = count + 1").bind(day),
    env.DB.prepare("DELETE FROM usage WHERE day < ?").bind(new Date(Date.now() - 3 * 86400_000).toISOString().slice(0, 10)),
  ]);
  return null;
}
