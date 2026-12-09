// Structure du rapport et synthèse finale.

import type { Brand } from "./catalog";
import type { Check, LabelData, Status } from "./checks";

export interface VisualResult {
  id: string;
  zone: string;
  status: Status;          // ok | doute | anomalie | absent (non visible)
  observation: string;
}

export interface PhotoQuality {
  slot: string;
  usable: boolean;
  issue: string | null;
}

export interface Identification {
  model: string | null;
  colorway: string | null;
  confidence: "faible" | "moyenne" | "elevee";
  sku_consistent: "oui" | "non" | "inconnu";
  sku_note: string | null;
}

export type Level = "rien" | "a_verifier" | "serieux" | "insuffisant";

export interface Report {
  id?: string;
  createdAt: number;
  brand: Brand;
  slots: string[];                // photos fournies
  identification: Identification;
  labels: { tag: LabelData | null; box: LabelData | null; tag2: LabelData | null };
  auto: Check[];
  visual: VisualResult[];
  quality: PhotoQuality[];
  level: Level;
  summary: string;
  model: string;                  // modèle d'IA utilisé
}

export function synthesize(r: Omit<Report, "level" | "summary">): { level: Level; summary: string } {
  const requiredBad = r.quality.filter((q) => (q.slot === "tag" || q.slot === "side") && !q.usable);
  if (requiredBad.length) {
    return {
      level: "insuffisant",
      summary: `Les photos ne permettent pas une analyse fiable : ${requiredBad.map((q) => q.issue ?? "photo inutilisable").join(" ; ")}. Reprenez ${requiredBad.length > 1 ? "ces photos" : "cette photo"} et relancez l'analyse.`,
    };
  }
  const strong = r.auto.filter((c) => c.status === "anomalie" && c.strong);
  const visualBad = r.visual.filter((v) => v.status === "anomalie");
  const doubts = [...r.auto, ...r.visual].filter((c) => c.status === "doute");
  const skuMismatch = r.identification.sku_consistent === "non";
  const score = strong.length * 3 + visualBad.length * 2 + doubts.length + (skuMismatch ? 2 : 0);

  if (strong.length || score >= 4) {
    const n = strong.length + visualBad.length + (skuMismatch ? 1 : 0);
    return {
      level: "serieux",
      summary: `${n > 1 ? `${n} incohérences sérieuses relevées` : "Une incohérence sérieuse relevée"}. Elles sont fréquentes sur les contrefaçons. Avant d'acheter, demandez une preuve d'achat, ou faites expertiser la paire par un service d'authentification reconnu.`,
    };
  }
  if (score >= 1) {
    return {
      level: "a_verifier",
      summary: `${score > 1 ? "Quelques points" : "Un point"} à vérifier, sans incohérence franche. Regardez les détails signalés et, si possible, ajoutez les photos manquantes pour affiner l'analyse.`,
    };
  }
  return {
    level: "rien",
    summary: "Aucune incohérence relevée sur les photos fournies. C'est encourageant, mais les meilleures copies peuvent passer une analyse photo : ce n'est pas une garantie d'authenticité.",
  };
}

export const STATUS_LABEL: Record<Status, string> = { ok: "Cohérent", doute: "À vérifier", anomalie: "Incohérent", absent: "Non vérifiable" };
export const LEVEL_TITLE: Record<Level, string> = {
  rien: "Aucune incohérence relevée",
  a_verifier: "Des points à vérifier",
  serieux: "Incohérences sérieuses",
  insuffisant: "Photos insuffisantes",
};
