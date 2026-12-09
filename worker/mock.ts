// Réponse simulée, utilisée uniquement en développement (MOCK = "1" et pas de clé d'API).
import type { Brand } from "../shared/catalog";
import type { ModelOutput } from "./analyze";

export function mockOutput(brand: Brand, provided: string[]): ModelOutput {
  const nike = brand === "nike";
  return {
    brand_seen: brand,
    identification: {
      model: nike ? "Dunk Low Retro" : "Samba OG",
      colorway: nike ? "Blanc et noir" : "Blanc nuage, noir, gomme",
      confidence: "elevee",
      sku_consistent: "oui",
      sku_note: nike ? "DD1391-100 correspond bien à la Dunk Low Retro blanc et noir." : "B75806 correspond à la Samba OG blanc, noir et gomme.",
    },
    tag: nike
      ? { sku: "DD1391-100", upc: "195237031122", size_us: "9", size_uk: "8", size_eu: "42.5", size_cm: "27", production_start: "02/06/24", production_end: "03/18/24" }
      : { sku: "B75806", upc: "4059811988270", size_us: "9", size_uk: "8.5", size_eu: "42 2/3", size_cm: "27", production_start: null, production_end: null },
    box: provided.includes("box")
      ? nike
        ? { sku: "DD1391-101", upc: "195237031122", size_us: "9", size_uk: "8", size_eu: "42.5", size_cm: "27", production_start: null, production_end: null }
        : { sku: "B75806", upc: "4059811988270", size_us: "9", size_uk: "8.5", size_eu: "42 2/3", size_cm: "27", production_start: null, production_end: null }
      : null,
    tag2: null,
    quality: provided.map((slot) => ({ slot, usable: true, issue: slot === "insole" ? "Légèrement sombre" : null })),
    checks: [
      { id: "logo", status: "ok", observation: nike ? "Swoosh à la courbe régulière, pointe fine, bien positionné sous le lacet." : "Trois bandes parallèles et régulièrement espacées." },
      { id: "heel_logo", status: "ok", observation: "Inscription du talon nette et centrée." },
      { id: "tag_print", status: "doute", observation: "La police de la ligne des tailles paraît légèrement plus épaisse que les autres lignes ; à comparer avec une photo de référence." },
      { id: "stitching", status: "ok", observation: "Coutures régulières, espacement constant le long du talon." },
      { id: "glue", status: "anomalie", observation: "Trace de colle nette au niveau de la jonction tige-semelle, côté médial avant." },
      { id: "insole", status: "ok", observation: "Logo de semelle intérieure net et centré." },
      { id: "outsole", status: "ok", observation: "Motifs de semelle nets et symétriques." },
      { id: "box_label", status: "ok", observation: "Étiquette de boîte proprement imprimée." },
      { id: "pair_match", status: "absent", observation: "Une seule étiquette fournie." },
    ],
  };
}
