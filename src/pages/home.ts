import { PHOTO_SLOTS, type Brand } from "../../shared/catalog";
import type { Report } from "../../shared/report";
import { navigate } from "../main";
import { PICTOS } from "../pictos";
import { html, raw, setTitle, toast } from "../ui";

const MAX_SIDE = 1568; // au-delà, l'API réduit l'image de toute façon

let state: { brand: Brand | null; photos: Record<string, { dataUrl: string; thumb: string }> } = { brand: null, photos: {} };

export function homePage(root: HTMLElement) {
  setTitle("");
  root.innerHTML = html`
    <header class="top wrap">
      <a class="logo" href="/">${raw(logo())}Pointure</a>
      <a class="top-link" href="#verifier">Vérifier une paire</a>
    </header>

    <main>
      <section class="hero wrap">
        <div class="hero-text">
          <h1>Vérifiez une paire de baskets avant de l'acheter.</h1>
          <p class="hero-lead">Photographiez l'étiquette et la chaussure : Pointure lit les étiquettes, recalcule les codes, compare la boîte et la paire, puis examine les coutures, les logos et les finitions. Vous obtenez un rapport clair des points cohérents et des points douteux.</p>
          <p class="hero-brands">Pour les baskets Nike et Adidas. Gratuit, sans inscription.</p>
          <a class="btn" href="#verifier">Commencer la vérification</a>
        </div>
        <figure class="specimen" aria-label="Ce que Pointure contrôle sur une étiquette de taille">
          <div class="spec-tag spec-first"><p class="tag-sizes"><span>US 9</span><span>UK 8</span><span>EUR 42,5</span><span>CM 27</span></p></div>
          <p class="spec-note"><strong>Tailles</strong> comparées à la boîte et à l'autre chaussure</p>
          <div class="spec-tag"><p class="tag-sku">DD1391-100</p></div>
          <p class="spec-note"><strong>Référence</strong> format vérifié, rapprochée du modèle photographié</p>
          <div class="spec-tag"><div class="tag-barcode" aria-hidden="true">${raw(barcode())}</div><p class="tag-upc">1 95237 03112 2</p></div>
          <p class="spec-note"><strong>Code-barres</strong> clé de contrôle recalculée</p>
          <div class="spec-tag spec-last"><p class="tag-dates">02/06/24 – 03/18/24</p></div>
          <p class="spec-note"><strong>Dates</strong> fenêtre de production plausible</p>
        </figure>
      </section>

      <section id="verifier" class="checker wrap">
        <h2>Vérifier une paire</h2>
        <form class="wizard" novalidate>
          <fieldset class="step">
            <legend><span class="step-n">1</span>Marque de la paire</legend>
            <div class="brand-pick">
              <label><input type="radio" name="brand" value="nike" ${state.brand === "nike" ? "checked" : ""}><span>Nike<small>Air Max, Dunk, Air Force 1, Jordan…</small></span></label>
              <label><input type="radio" name="brand" value="adidas" ${state.brand === "adidas" ? "checked" : ""}><span>Adidas<small>Samba, Gazelle, Stan Smith, Superstar…</small></span></label>
            </div>
          </fieldset>

          <fieldset class="step">
            <legend><span class="step-n">2</span>Photos</legend>
            <p class="step-help">Deux photos suffisent pour commencer. Chaque photo en plus rend l'analyse plus complète. Lumière du jour, sans flash, objet net et en entier.</p>
            <ul class="slots">${PHOTO_SLOTS.map(
              (s) => html`<li class="slot ${state.photos[s.id] ? "has-photo" : ""}" data-slot="${s.id}">
                <label>
                  <input type="file" accept="image/*" data-slot-input="${s.id}">
                  <span class="slot-visual">${state.photos[s.id] ? html`<img src="${state.photos[s.id].thumb}" alt="">` : raw(PICTOS[s.id])}</span>
                  <span class="slot-text"><strong>${s.label}</strong>${s.required ? html`<em class="req">obligatoire</em>` : ""}<span>${s.hint}</span></span>
                </label>
                ${state.photos[s.id] ? html`<button type="button" class="slot-remove" data-remove="${s.id}" aria-label="Retirer la photo ${s.label}">Retirer</button>` : ""}
              </li>`,
            )}</ul>
          </fieldset>

          <fieldset class="step">
            <legend><span class="step-n">3</span>Analyse</legend>
            <p class="step-help">Les photos sont envoyées à un modèle d'IA (Claude, d'Anthropic) pour l'analyse, puis effacées. Seul le rapport écrit est conservé 90 jours, pour que vous puissiez le partager.</p>
            <p class="form-error" role="alert" hidden></p>
            <button class="btn btn-big" type="submit">Analyser la paire</button>
            <div class="progress" hidden aria-live="polite"><span class="spinner" aria-hidden="true"></span><span data-progress>Lecture des étiquettes…</span></div>
          </fieldset>
        </form>
      </section>

      <section class="method wrap">
        <h2>Comment l'analyse fonctionne</h2>
        <div class="method-grid">
          <div>
            <h3>Ce que le code vérifie</h3>
            <p>Les informations lues sur les étiquettes sont contrôlées par des règles fixes : format de la référence, clé de contrôle du code-barres, cohérence des dates de production, concordance entre la boîte et la paire, entre la chaussure gauche et la droite. Ces contrôles sont objectifs et reproductibles.</p>
          </div>
          <div>
            <h3>Ce que l'IA examine</h3>
            <p>Un modèle de vision observe les coutures, les logos, la colle, l'impression des étiquettes et des semelles. Il décrit ce qu'il voit, signale ce qui paraît anormal, et indique quand une photo ne permet pas de juger.</p>
          </div>
          <div>
            <h3>Ce que le rapport ne dit pas</h3>
            <p>Pointure ne certifie jamais qu'une paire est authentique. Les meilleures copies peuvent passer une analyse photo. Pour un achat important, faites appel à un service d'authentification physique.</p>
          </div>
        </div>
      </section>
    </main>
    ${raw(footer())}`.html;

  const form = root.querySelector("form")!;
  form.querySelectorAll<HTMLInputElement>("input[name=brand]").forEach((r) => r.addEventListener("change", () => (state.brand = r.value as Brand)));
  form.querySelectorAll<HTMLInputElement>("[data-slot-input]").forEach((input) =>
    input.addEventListener("change", async () => {
      const f = input.files?.[0];
      if (!f) return;
      try {
        state.photos[input.dataset.slotInput!] = await prepare(f);
        homePage(root);
        root.querySelector(`[data-slot="${input.dataset.slotInput}"]`)?.scrollIntoView({ block: "nearest" });
      } catch {
        toast("Cette image n'a pas pu être lue. Essayez un autre format (JPEG, PNG).", "error");
      }
    }),
  );
  form.querySelectorAll<HTMLElement>("[data-remove]").forEach((b) =>
    b.addEventListener("click", () => {
      delete state.photos[b.dataset.remove!];
      homePage(root);
      document.getElementById("verifier")?.scrollIntoView();
    }),
  );
  form.addEventListener("submit", (e) => submit(e, form));
  if (location.hash === "#verifier") document.getElementById("verifier")?.scrollIntoView();
}

async function submit(e: Event, form: HTMLFormElement) {
  e.preventDefault();
  const err = form.querySelector(".form-error") as HTMLElement;
  const btn = form.querySelector("button[type=submit]") as HTMLButtonElement;
  const progress = form.querySelector(".progress") as HTMLElement;
  err.hidden = true;
  const missing = PHOTO_SLOTS.filter((s) => s.required && !state.photos[s.id]).map((s) => s.label.toLowerCase());
  const problem = !state.brand ? "Choisissez d'abord la marque de la paire." : missing.length ? `Ajoutez la photo obligatoire : ${missing.join(" et ")}.` : null;
  if (problem) {
    err.textContent = problem;
    err.hidden = false;
    return;
  }
  btn.hidden = true;
  progress.hidden = false;
  const steps = ["Lecture des étiquettes…", "Contrôle des codes-barres et des références…", "Examen des coutures et des logos…", "Rédaction du rapport…"];
  let i = 0;
  const timer = setInterval(() => (progress.querySelector("[data-progress]")!.textContent = steps[Math.min(++i, steps.length - 1)]), 4500);
  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ brand: state.brand, photos: Object.fromEntries(Object.entries(state.photos).map(([k, v]) => [k, v.dataUrl])) }),
    });
    const data = await res.json().catch(() => ({ error: "Réponse illisible du serveur." }));
    if (!res.ok) throw new Error(data.error ?? `Erreur ${res.status}`);
    const thumbs = Object.fromEntries(Object.entries(state.photos).map(([k, v]) => [k, v.thumb]));
    state = { brand: state.brand, photos: {} };
    navigate(`/rapport/${(data as Report).id}`, { report: data, thumbs });
  } catch (ex) {
    err.textContent = (ex as Error).message;
    err.hidden = false;
    btn.hidden = false;
    progress.hidden = true;
  } finally {
    clearInterval(timer);
  }
}

/** Réduit la photo (orientation EXIF respectée) et prépare une vignette. */
async function prepare(file: File): Promise<{ dataUrl: string; thumb: string }> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const draw = (max: number, q: number) => {
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * s);
    c.height = Math.round(bmp.height * s);
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", q);
  };
  return { dataUrl: draw(MAX_SIDE, 0.86), thumb: draw(320, 0.8) };
}

function barcode(): string {
  // Code-barres décoratif (motif fixe), juste pour illustrer
  const widths = [2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 1, 2, 1, 3, 1, 2, 1, 1, 2, 2, 1, 1, 3, 1, 2, 1, 2];
  let x = 0, out = "";
  widths.forEach((w, i) => {
    if (i % 2 === 0) out += `<rect x="${x}" y="0" width="${w}" height="40"/>`;
    x += w;
  });
  return `<svg viewBox="0 0 ${x} 40" preserveAspectRatio="none">${out}</svg>`;
}

export function logo(): string {
  return `<svg class="logo-mark" viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="3" width="34" height="34" rx="7" fill="currentColor"/><path d="M11 27h18M11 21h11M11 15h18" stroke="var(--paper)" stroke-width="3.2" stroke-linecap="round"/></svg>`;
}

export function footer(): string {
  return html`<footer class="foot wrap">
    <p>Pointure est un outil indépendant, conçu par <a href="https://joelbroutin.fr">Joel Broutin</a>, développeur web à Wimereux. Il n'est affilié ni à Nike ni à Adidas ; ces marques appartiennent à leurs propriétaires.</p>
    <p>Un rapport Pointure est une aide à la décision, pas un certificat d'authenticité.</p>
  </footer>`.html;
}
