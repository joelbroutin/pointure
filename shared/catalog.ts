// Protocole photo et points de contrôle, par marque.
// Les contrôles visuels sont volontairement factuels et prudents : ils décrivent
// ce qu'on observe, jamais une certitude sur l'authenticité.

export type Brand = "nike" | "adidas";

export interface PhotoSlot {
  id: string;
  label: string;
  hint: string;
  required: boolean;
}

export interface VisualCheck {
  id: string;
  zone: string;        // libellé court affiché
  photo: string[];     // emplacements photo où regarder
  question: string;    // consigne donnée au modèle
}

export const BRANDS: Record<Brand, { name: string; skuLabel: string; skuExample: string }> = {
  nike: { name: "Nike", skuLabel: "référence (style code)", skuExample: "DD1391-100" },
  adidas: { name: "Adidas", skuLabel: "numéro d'article", skuExample: "GZ5922" },
};

export const PHOTO_SLOTS: PhotoSlot[] = [
  { id: "tag", label: "Étiquette de taille", hint: "À l'intérieur de la languette ou sur la paroi intérieure. De face, nette, toutes les lignes lisibles.", required: true },
  { id: "side", label: "Profil extérieur", hint: "La chaussure entière, de côté, à hauteur de semelle, sur un fond uni.", required: true },
  { id: "box", label: "Étiquette de la boîte", hint: "L'étiquette blanche collée sur le petit côté de la boîte, de face.", required: false },
  { id: "insole", label: "Semelle intérieure", hint: "Vue du dessus, intérieur de la chaussure, avec le logo imprimé.", required: false },
  { id: "heel", label: "Talon", hint: "L'arrière de la chaussure, bien droit, avec le logo ou la broderie du talon.", required: false },
  { id: "outsole", label: "Semelle extérieure", hint: "Le dessous de la chaussure, à plat, en entier.", required: false },
  { id: "tag2", label: "Étiquette de l'autre chaussure", hint: "Même photo que la première étiquette, sur la seconde chaussure de la paire.", required: false },
];

const COMMON: VisualCheck[] = [
  { id: "tag_print", zone: "Impression de l'étiquette", photo: ["tag", "tag2"], question: "L'impression de l'étiquette de taille est-elle nette, avec une police régulière, des caractères bien formés, des lignes alignées et un espacement homogène ? Signale bavures, caractères épais ou flous, décalages, fautes." },
  { id: "stitching", zone: "Coutures", photo: ["side", "heel"], question: "Les coutures visibles sont-elles régulières (espacement constant, lignes droites ou courbes parallèles aux bords, pas de fils qui dépassent, pas de points sautés) ?" },
  { id: "glue", zone: "Finitions et colle", photo: ["side", "heel", "outsole"], question: "Y a-t-il des traces de colle, des bavures, des jours entre la tige et la semelle, des découpes irrégulières ?" },
  { id: "insole", zone: "Semelle intérieure", photo: ["insole"], question: "Le logo de la semelle intérieure est-il net, bien centré, avec des contours propres et une impression qui ne s'écaille pas anormalement pour une paire neuve ou peu portée ?" },
  { id: "outsole", zone: "Semelle extérieure", photo: ["outsole"], question: "Les motifs et inscriptions moulés de la semelle extérieure sont-ils nets, profonds et symétriques ?" },
  { id: "box_label", zone: "Étiquette de la boîte", photo: ["box"], question: "L'étiquette de la boîte est-elle imprimée proprement (police, alignement, code-barres net), et le nom du modèle et du coloris sont-ils cohérents avec la chaussure photographiée ?" },
  { id: "pair_match", zone: "Cohérence de la paire", photo: ["tag", "tag2"], question: "Les deux étiquettes de taille de la paire sont-elles cohérentes entre elles (même référence, même taille, même fenêtre de production) ? Des numéros de série ou d'identifiant différents sont normaux si présents." },
];

export const VISUAL_CHECKS: Record<Brand, VisualCheck[]> = {
  nike: [
    { id: "logo", zone: "Swoosh", photo: ["side"], question: "Le Swoosh a-t-il une forme régulière (courbe fluide, pointe fine et effilée, épaisseur cohérente), est-il placé et orienté comme sur ce modèle authentique ?" },
    { id: "heel_logo", zone: "Logo du talon", photo: ["heel"], question: "Le logo ou la broderie du talon (Nike, Air, Jumpman selon le modèle) est-il net, symétrique, bien centré, avec des lettres régulières ?" },
    ...COMMON,
  ],
  adidas: [
    { id: "logo", zone: "Trois bandes et logos", photo: ["side", "heel"], question: "Les trois bandes sont-elles parallèles, de largeur égale, régulièrement espacées et cousues ou posées proprement ? Les logos (trèfle, Performance, Boost, etc. selon le modèle) sont-ils nets et proportionnés ?" },
    { id: "heel_logo", zone: "Talon", photo: ["heel"], question: "Le talon (renfort, logo imprimé ou brodé) est-il symétrique, net, avec des lettres régulières ?" },
    ...COMMON,
  ],
};
