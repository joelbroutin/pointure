// Contrôles automatiques, calculés par du code (pas par l'IA) à partir des
// informations lues sur les étiquettes. Ils sont reproductibles et testés.

import type { Brand } from "./catalog";

export type Status = "ok" | "doute" | "anomalie" | "absent";

export interface Check {
  id: string;
  label: string;
  status: Status;
  detail: string;
  strong?: boolean; // anomalie qui pèse lourd (preuve d'incohérence objective)
}

export interface LabelData {
  sku?: string | null;
  upc?: string | null;
  size_us?: string | null;
  size_uk?: string | null;
  size_eu?: string | null;
  size_cm?: string | null;
  production_start?: string | null;
  production_end?: string | null;
}

/* ---------------- Références ---------------- */

export function normSku(s: string | null | undefined): string | null {
  if (!s) return null;
  const v = s.toUpperCase().replace(/\s+/g, "").replace(/[‐-―]/g, "-");
  return v || null;
}

const SKU_PATTERNS: Record<Brand, RegExp> = {
  nike: /^[A-Z0-9]{6}-\d{3}$/,           // ex. DD1391-100, 555088-134
  adidas: /^[A-Z]{1,2}\d{4,5}$/,          // ex. GZ5922, B37571, IF1477
};

export function skuFormatOk(brand: Brand, sku: string): boolean {
  return SKU_PATTERNS[brand].test(sku);
}

/* ---------------- Codes-barres (GTIN / UPC / EAN) ---------------- */

/** Vérifie la clé de contrôle d'un GTIN-8, UPC-A (12), EAN-13 ou GTIN-14. */
export function gtinValid(raw: string): boolean {
  const d = raw.replace(/\s+/g, "");
  if (!/^\d+$/.test(d) || ![8, 12, 13, 14].includes(d.length)) return false;
  const digits = d.split("").map(Number);
  const check = digits.pop()!;
  let sum = 0;
  // En partant de la droite (hors clé), poids 3 puis 1 en alternance.
  for (let i = digits.length - 1, w = 3; i >= 0; i--, w = w === 3 ? 1 : 3) sum += digits[i] * w;
  return (10 - (sum % 10)) % 10 === check;
}

export function normGtin(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const d = raw.replace(/\D/g, "");
  return d.length ? d : null;
}

/** Un UPC-A (12 chiffres) et un EAN-13 qui commence par 0 désignent le même produit. */
export function sameGtin(a: string, b: string): boolean {
  const pad = (s: string) => s.padStart(14, "0");
  return pad(a) === pad(b);
}

/* ---------------- Tailles ---------------- */

/** Lit « 9.5 », « 9,5 », « 9½ », « 42 2/3 », « 42⅔ », « 27.5cm ». */
export function parseSize(raw: string | null | undefined): number | null {
  if (!raw) return null;
  let s = raw.toLowerCase().replace(/cm|us|uk|eur?|fr|jp|m(?=\s|\d|$)|w(?=\s|\d|$)/g, " ").replace(",", ".").trim();
  const fracs: Record<string, number> = { "½": 0.5, "⅓": 1 / 3, "⅔": 2 / 3, "¼": 0.25, "¾": 0.75 };
  let extra = 0;
  for (const [c, v] of Object.entries(fracs)) if (s.includes(c)) { extra += v; s = s.replace(c, " "); }
  const m = s.match(/(\d+(?:\.\d+)?)(?:\s+(\d)\/(\d))?/);
  if (!m) return extra || null;
  let v = Number(m[1]) + extra;
  if (m[2] && m[3]) v += Number(m[2]) / Number(m[3]);
  return Number.isFinite(v) && v > 0 && v < 60 ? v : null;
}

/* ---------------- Dates de production (Nike) ---------------- */

/** Nike imprime une fenêtre de production « MM/JJ/AA - MM/JJ/AA ». */
export function parseNikeDate(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (!m) return null;
  const mo = Number(m[1]), da = Number(m[2]);
  let y = Number(m[3]);
  if (y < 100) y += 2000;
  if (mo < 1 || mo > 12 || da < 1 || da > 31) return null;
  const d = new Date(Date.UTC(y, mo - 1, da));
  return d.getUTCMonth() === mo - 1 ? d : null;
}

const DAY = 86400_000;

/* ---------------- Contrôles ---------------- */

export function autoChecks(brand: Brand, tag: LabelData | null, box: LabelData | null, tag2: LabelData | null, today = new Date()): Check[] {
  const out: Check[] = [];
  const brandName = brand === "nike" ? "Nike" : "Adidas";

  // 1. Format de la référence
  const sku = normSku(tag?.sku);
  if (!sku) {
    out.push({ id: "sku_format", label: "Référence de l'étiquette", status: "absent", detail: "La référence n'a pas pu être lue sur l'étiquette de taille. Reprenez une photo plus nette, de face." });
  } else if (skuFormatOk(brand, sku)) {
    out.push({ id: "sku_format", label: "Référence de l'étiquette", status: "ok", detail: `« ${sku} » a le format habituel des références ${brandName}.` });
  } else {
    out.push({ id: "sku_format", label: "Référence de l'étiquette", status: "anomalie", strong: true, detail: `« ${sku} » n'a pas le format des références ${brandName} (${brand === "nike" ? "six caractères, un tiret, trois chiffres, ex. DD1391-100" : "une ou deux lettres suivies de 4 ou 5 chiffres, ex. GZ5922"}). Vérifiez la lecture, puis l'étiquette elle-même.` });
  }

  // 2. Code-barres de l'étiquette et de la boîte
  for (const [src, data, label] of [["tag", tag, "de l'étiquette"], ["box", box, "de la boîte"]] as const) {
    const g = normGtin(data?.upc);
    if (!data) continue;
    if (!g) {
      out.push({ id: `gtin_${src}`, label: `Code-barres ${label}`, status: "absent", detail: `Aucun numéro de code-barres lisible ${label}.` });
    } else if (gtinValid(g)) {
      out.push({ id: `gtin_${src}`, label: `Code-barres ${label}`, status: "ok", detail: `Le numéro ${g} est un code-barres valide : sa clé de contrôle est juste.` });
    } else {
      out.push({ id: `gtin_${src}`, label: `Code-barres ${label}`, status: "anomalie", strong: true, detail: `Le numéro ${g} n'est pas un code-barres valide : sa clé de contrôle (dernier chiffre) est fausse. Les vraies étiquettes sont générées par les systèmes de la marque et ne contiennent pas ce genre d'erreur. Vérifiez d'abord que tous les chiffres ont bien été lus.` });
    }
  }

  // 3. Fenêtre de production (Nike)
  if (brand === "nike" && tag) {
    const a = parseNikeDate(tag.production_start), b = parseNikeDate(tag.production_end);
    if (!tag.production_start && !tag.production_end) {
      out.push({ id: "dates", label: "Dates de production", status: "absent", detail: "Les deux dates de production (format MM/JJ/AA) n'ont pas été trouvées sur l'étiquette." });
    } else if (!a || !b) {
      out.push({ id: "dates", label: "Dates de production", status: "doute", detail: `Les dates lues (« ${tag.production_start ?? "?"} » et « ${tag.production_end ?? "?"} ») ne sont pas au format habituel MM/JJ/AA.` });
    } else {
      const span = (b.getTime() - a.getTime()) / DAY;
      if (span < 0) {
        out.push({ id: "dates", label: "Dates de production", status: "anomalie", strong: true, detail: `La date de fin (${tag.production_end}) précède la date de début (${tag.production_start}).` });
      } else if (b.getTime() > today.getTime() + 31 * DAY) {
        out.push({ id: "dates", label: "Dates de production", status: "anomalie", strong: true, detail: `La fenêtre de production se termine le ${tag.production_end}, une date située dans le futur.` });
      } else if (span > 150) {
        out.push({ id: "dates", label: "Dates de production", status: "doute", detail: `La fenêtre de production dure ${Math.round(span)} jours, plus longue que d'habitude (en général un à trois mois).` });
      } else {
        out.push({ id: "dates", label: "Dates de production", status: "ok", detail: `Fenêtre de production cohérente : du ${tag.production_start} au ${tag.production_end} (${Math.round(span)} jours).` });
      }
    }
  }

  // 4. Étiquette et boîte : même produit ?
  if (tag && box) {
    const bs = normSku(box.sku);
    if (sku && bs) {
      out.push(sku === bs
        ? { id: "box_sku", label: "Référence boîte / étiquette", status: "ok", detail: `La boîte et l'étiquette portent la même référence (${sku}).` }
        : { id: "box_sku", label: "Référence boîte / étiquette", status: "anomalie", strong: true, detail: `La boîte indique ${bs}, l'étiquette ${sku}. Une boîte qui ne correspond pas à la paire est fréquente sur les copies, mais aussi quand une paire authentique a été remise dans une autre boîte.` });
    }
    const tg = normGtin(tag.upc), bg = normGtin(box.upc);
    if (tg && bg) {
      out.push(sameGtin(tg, bg)
        ? { id: "box_gtin", label: "Code-barres boîte / étiquette", status: "ok", detail: "La boîte et l'étiquette portent le même code-barres." }
        : { id: "box_gtin", label: "Code-barres boîte / étiquette", status: "anomalie", strong: true, detail: `Codes-barres différents : ${bg} sur la boîte, ${tg} sur l'étiquette. Chaque taille d'un modèle a son propre code-barres, qui doit être identique sur la boîte et sur la chaussure.` });
    }
    const diffs: string[] = [];
    for (const [k, n] of [["size_us", "US"], ["size_uk", "UK"], ["size_eu", "EU"], ["size_cm", "cm"]] as const) {
      const x = parseSize(tag[k]), y = parseSize(box[k]);
      if (x != null && y != null && Math.abs(x - y) > 0.01) diffs.push(`${n} ${tag[k]} sur l'étiquette contre ${box[k]} sur la boîte`);
    }
    const compared = (["size_us", "size_uk", "size_eu", "size_cm"] as const).some((k) => parseSize(tag[k]) != null && parseSize(box[k]) != null);
    if (compared) {
      out.push(diffs.length
        ? { id: "box_size", label: "Taille boîte / étiquette", status: "anomalie", strong: true, detail: `Tailles différentes : ${diffs.join(" ; ")}.` }
        : { id: "box_size", label: "Taille boîte / étiquette", status: "ok", detail: "Les tailles de la boîte et de l'étiquette concordent." });
    }
  }

  // 5. Les deux chaussures de la paire
  if (tag && tag2) {
    const s2 = normSku(tag2.sku);
    const sizeDiff = (["size_us", "size_uk", "size_eu", "size_cm"] as const).find((k) => {
      const x = parseSize(tag[k]), y = parseSize(tag2[k]);
      return x != null && y != null && Math.abs(x - y) > 0.01;
    });
    if (sku && s2 && sku !== s2) {
      out.push({ id: "pair", label: "Les deux chaussures", status: "anomalie", strong: true, detail: `Les deux chaussures ne portent pas la même référence (${sku} et ${s2}).` });
    } else if (sizeDiff) {
      out.push({ id: "pair", label: "Les deux chaussures", status: "doute", detail: `Les deux étiquettes n'indiquent pas la même taille (${tag[sizeDiff]} et ${tag2[sizeDiff]}). Certaines paires sont volontairement dépareillées, mais c'est rare.` });
    } else if (sku && s2) {
      out.push({ id: "pair", label: "Les deux chaussures", status: "ok", detail: "Les deux étiquettes de la paire portent la même référence et la même taille." });
    }
  }
  return out;
}
