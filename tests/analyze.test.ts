import { describe, expect, it } from "vitest";
import { buildRequest, sanitize, toVisual } from "../worker/analyze";
import { mockOutput } from "../worker/mock";
import { VISUAL_CHECKS } from "../shared/catalog";

describe("requête envoyée à Claude", () => {
  const img = { mediaType: "image/jpeg", data: "AAAA" };
  const req = buildRequest("nike", { tag: img, side: img, box: img }, "claude-sonnet-5-5") as any;
  it("impose l'outil de rapport", () => {
    expect(req.tool_choice).toEqual({ type: "tool", name: "rapport_authentification" });
    expect(req.tools[0].input_schema.properties.checks.items.properties.id.enum).toEqual(VISUAL_CHECKS.nike.map((c) => c.id));
  });
  it("envoie chaque photo précédée de son libellé", () => {
    const content = req.messages[0].content;
    expect(content.filter((c: any) => c.type === "image")).toHaveLength(3);
    expect(content[0].text).toContain("Étiquette de taille");
    expect(content.at(-1).text).toContain("Semelle intérieure");
  });
});

describe("sortie du modèle", () => {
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
