import { describe, expect, it } from "vitest";
import { buildRequest, sanitize, toVisual } from "../worker/analyze";
import { mockOutput } from "../worker/mock";
import { VISUAL_CHECKS } from "../shared/catalog";

describe("requête envoyée à Claude", () => {
  const img = { mediaType: "image/jpeg", data: "AAAA" };
  const req = buildRequest("nike", { tag: img, side: img, box: img }, "claude-sonnet-5-5") as any;
  it("impose une sortie JSON conforme au schéma", () => {
    expect(req.tool_choice).toBeUndefined();
    expect(req.output_config.format.type).toBe("json_schema");
    expect(req.output_config.format.schema.properties.checks.items.properties.id.enum).toEqual(VISUAL_CHECKS.nike.map((c) => c.id));
  });
  it("respecte les règles des sorties structurées", () => {
    const schema = req.output_config.format.schema;
    let unions = 0;
    const walk = (n: any) => {
      if (!n || typeof n !== "object") return;
      if (n.type === "object") {
        expect(n.additionalProperties).toBe(false);
        expect([...n.required].sort()).toEqual(Object.keys(n.properties).sort());
      }
      if (Array.isArray(n.type) || n.anyOf) unions++;
      Object.values(n.properties ?? {}).forEach(walk);
      walk(n.items);
    };
    walk(schema);
    expect(unions).toBeLessThanOrEqual(16);
  });
  it("envoie chaque photo précédée de son libellé", () => {
    const content = req.messages[0].content;
    expect(content.filter((c: any) => c.type === "image")).toHaveLength(3);
    expect(content[0].text).toContain("Étiquette de taille");
    expect(content.at(-1).text).toContain("Semelle intérieure");
  });
});

describe("sortie du modèle", () => {
  it("accepte les majuscules et les étiquettes absentes", () => {
    const s = sanitize({ brand_seen: "Nike", identification: { model: "", colorway: "", confidence: "Élevée", sku_consistent: "OUI", sku_note: "" }, tag: { present: true, sku: "DD1391-100", upc: "", size_us: "9", size_uk: "", size_eu: "", size_cm: "", production_start: "", production_end: "" }, box: { present: false }, tag2: { present: false }, quality: [], checks: [{ id: "logo", status: "OK", observation: "net" }] } as any);
    expect(s.brand_seen).toBe("nike");
    expect(s.identification.confidence).toBe("elevee");
    expect(s.identification.model).toBeNull();
    expect(s.tag?.upc).toBeNull();
    expect(s.box).toBeNull();
    expect(s.checks[0].status).toBe("ok");
  });
  it("nettoie les valeurs inattendues", () => {
    const s = sanitize({ brand_seen: "puma", identification: { confidence: "absolue" }, quality: "x", checks: [{ id: "logo", status: "parfait", observation: 3 }] } as any);
    expect(s.brand_seen).toBe("inconnu");
    expect(s.identification.confidence).toBe("faible");
    expect(s.quality).toEqual([]);
    expect(s.checks[0].status).toBe("doute");
  });
  it("marque « non vérifiable » les contrôles sans photo", () => {
    const v = toVisual("nike", mockOutput("nike", ["tag", "side"]), ["tag", "side"]);
    expect(v.find((x) => x.id === "insole")?.status).toBe("absent");
    expect(v.find((x) => x.id === "logo")?.status).toBe("ok");
  });
});
