import { describe, expect, it } from "vitest";
import { autoChecks, gtinValid, parseNikeDate, parseSize, sameGtin, skuFormatOk } from "../shared/checks";
import { synthesize } from "../shared/report";

describe("codes-barres", () => {
  it("valide les exemples officiels UPC-A et EAN-13", () => {
    expect(gtinValid("036000291452")).toBe(true); // UPC-A de référence
    expect(gtinValid("4006381333931")).toBe(true); // EAN-13 de référence
    expect(gtinValid("96385074")).toBe(true); // EAN-8
  });
  it("refuse une clé de contrôle fausse", () => {
    expect(gtinValid("036000291453")).toBe(false);
    expect(gtinValid("4006381333932")).toBe(false);
    expect(gtinValid("12345")).toBe(false);
  });
  it("un UPC-A et son EAN-13 sont le même produit", () => {
    expect(sameGtin("036000291452", "0036000291452")).toBe(true);
  });
});

describe("références", () => {
  it("formats Nike et Adidas", () => {
    expect(skuFormatOk("nike", "DD1391-100")).toBe(true);
    expect(skuFormatOk("nike", "555088-134")).toBe(true);
    expect(skuFormatOk("nike", "DD1391100")).toBe(false);
    expect(skuFormatOk("adidas", "GZ5922")).toBe(true);
    expect(skuFormatOk("adidas", "B37571")).toBe(true);
    expect(skuFormatOk("adidas", "DD1391-100")).toBe(false);
  });
});

describe("tailles et dates", () => {
  it("lit les tailles sous toutes leurs formes", () => {
    expect(parseSize("9.5")).toBe(9.5);
    expect(parseSize("9,5")).toBe(9.5);
    expect(parseSize("9½")).toBe(9.5);
    expect(parseSize("42 2/3")).toBeCloseTo(42.667, 2);
    expect(parseSize("42⅔")).toBeCloseTo(42.667, 2);
    expect(parseSize("27.5 cm")).toBe(27.5);
    expect(parseSize("US 10")).toBe(10);
  });
  it("lit les dates Nike", () => {
    expect(parseNikeDate("03/14/23")?.toISOString().slice(0, 10)).toBe("2023-03-14");
    expect(parseNikeDate("13/14/23")).toBeNull();
    expect(parseNikeDate("02/30/23")).toBeNull();
  });
});

describe("contrôles automatiques", () => {
  const tag = { sku: "DD1391-100", upc: "036000291452", size_us: "9", size_uk: "8", size_eu: "42.5", size_cm: "27", production_start: "01/10/24", production_end: "03/02/24" };
  const today = new Date("2026-12-09");

  it("une paire cohérente ne lève aucune anomalie", () => {
    const c = autoChecks("nike", tag, { ...tag }, { ...tag }, today);
    expect(c.filter((x) => x.status !== "ok")).toEqual([]);
  });

  it("repère une boîte qui ne correspond pas", () => {
    const c = autoChecks("nike", tag, { ...tag, sku: "DD1391-101", size_us: "9.5" }, null, today);
    expect(c.find((x) => x.id === "box_sku")?.status).toBe("anomalie");
    expect(c.find((x) => x.id === "box_size")?.status).toBe("anomalie");
  });

  it("repère un code-barres inventé", () => {
    const c = autoChecks("nike", { ...tag, upc: "036000291453" }, null, null, today);
    expect(c.find((x) => x.id === "gtin_tag")?.status).toBe("anomalie");
  });

  it("repère des dates impossibles", () => {
    const c1 = autoChecks("nike", { ...tag, production_start: "05/01/24", production_end: "03/02/24" }, null, null, today);
    expect(c1.find((x) => x.id === "dates")?.status).toBe("anomalie");
    const c2 = autoChecks("nike", { ...tag, production_start: "01/01/28", production_end: "02/01/28" }, null, null, today);
    expect(c2.find((x) => x.id === "dates")?.status).toBe("anomalie");
  });

  it("ne contrôle pas les dates Nike sur une Adidas", () => {
    const c = autoChecks("adidas", { sku: "GZ5922", upc: "4006381333931" }, null, null, today);
    expect(c.find((x) => x.id === "dates")).toBeUndefined();
    expect(c.find((x) => x.id === "sku_format")?.status).toBe("ok");
  });
});

describe("synthèse", () => {
  const base = {
    createdAt: 0, brand: "nike" as const, slots: ["tag", "side"], model: "test",
    identification: { model: "Dunk Low", colorway: "Blanc/Noir", confidence: "elevee" as const, sku_consistent: "oui" as const, sku_note: null },
    labels: { tag: null, box: null, tag2: null },
    quality: [{ slot: "tag", usable: true, issue: null }, { slot: "side", usable: true, issue: null }],
  };
  it("rien à signaler", () => {
    expect(synthesize({ ...base, auto: [{ id: "a", label: "a", status: "ok", detail: "" }], visual: [] }).level).toBe("rien");
  });
  it("une anomalie forte suffit", () => {
    expect(synthesize({ ...base, auto: [{ id: "a", label: "a", status: "anomalie", strong: true, detail: "" }], visual: [] }).level).toBe("serieux");
  });
  it("photo obligatoire floue : analyse insuffisante", () => {
    expect(synthesize({ ...base, quality: [{ slot: "tag", usable: false, issue: "étiquette floue" }], auto: [], visual: [] }).level).toBe("insuffisant");
  });
});
