import { PHOTO_SLOTS } from "../../shared/catalog";
import { LEVEL_TITLE, STATUS_LABEL, type Report } from "../../shared/report";
import { fmtDate, html, raw, setTitle, toast } from "../ui";
import { footer, logo } from "./home";

const slotLabel = (id: string) => PHOTO_SLOTS.find((s) => s.id === id)?.label ?? id;

export async function reportPage(root: HTMLElement, id: string, st: { report?: Report; thumbs?: Record<string, string> } | null) {
  setTitle("Rapport");
  let r = st?.report;
  if (!r) {
    root.innerHTML = html`<main class="wrap report"><p class="loading"><span class="spinner"></span>Chargement du rapport…</p></main>`.html;
    const res = await fetch(`/api/reports/${id}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      root.innerHTML = html`<main class="wrap report"><p class="callout callout-bad">${data.error ?? "Rapport introuvable."}</p><p><a class="btn" href="/">Vérifier une paire</a></p></main>`.html;
      return;
    }
    r = data as Report;
  }
  const thumbs = st?.thumbs ?? {};
  const brandName = r.brand === "nike" ? "Nike" : "Adidas";
  const idf = r.identification;
  const labels: [string, string][] = [["tag", "Étiquette"], ["tag2", "Autre chaussure"], ["box", "Boîte"]];
  const shownLabels = labels.filter(([k]) => (r!.labels as any)[k]);
  const fields: [string, string][] = [["sku", "Référence"], ["size_us", "US"], ["size_uk", "UK"], ["size_eu", "EU"], ["size_cm", "cm"], ["upc", "Code-barres"], ["production_start", "Production, début"], ["production_end", "Production, fin"]];
  const counts = (list: { status: string }[]) => ({
    anomalie: list.filter((c) => c.status === "anomalie").length,
    doute: list.filter((c) => c.status === "doute").length,
    ok: list.filter((c) => c.status === "ok").length,
  });
  const all = counts([...r.auto, ...r.visual]);

  root.innerHTML = html`
    <header class="top wrap">
      <a class="logo" href="/">${raw(logo())}Pointure</a>
      <a class="top-link" href="/#verifier">Vérifier une autre paire</a>
    </header>
    <main class="wrap report">
      <section class="verdict verdict-${r.level}">
        <p class="verdict-kicker">Rapport du ${fmtDate(r.createdAt)} · ${brandName}${idf.model ? ` · ${idf.model}` : ""}</p>
        <h1>${LEVEL_TITLE[r.level]}</h1>
        <p class="verdict-summary">${r.summary}</p>
        <p class="verdict-counts"><span class="n-bad">${all.anomalie} incohérent${all.anomalie > 1 ? "s" : ""}</span><span class="n-warn">${all.doute} à vérifier</span><span class="n-ok">${all.ok} cohérent${all.ok > 1 ? "s" : ""}</span></p>
        <div class="verdict-actions">
          <button class="btn btn-light" data-share>Copier le lien du rapport</button>
          <button class="btn btn-ghost-light" data-print>Imprimer ou enregistrer en PDF</button>
        </div>
      </section>

      ${r.model === "simulation" ? html`<p class="callout">Rapport de démonstration généré sans IA (mode simulation de développement).</p>` : ""}

      <section class="block">
        <h2>Modèle identifié</h2>
        <dl class="ident">
          <div><dt>Modèle</dt><dd>${idf.model ?? "Non reconnu"}</dd></div>
          <div><dt>Coloris</dt><dd>${idf.colorway ?? "—"}</dd></div>
          <div><dt>Confiance</dt><dd>${{ faible: "Faible", moyenne: "Moyenne", elevee: "Élevée" }[idf.confidence]}</dd></div>
          <div><dt>Référence et modèle</dt><dd>${{ oui: "Concordent", non: "Ne concordent pas", inconnu: "Non vérifiable" }[idf.sku_consistent]}${idf.sku_note ? html`<small>${idf.sku_note}</small>` : ""}</dd></div>
        </dl>
      </section>

      <section class="block">
        <h2>Contrôles automatiques</h2>
        <p class="block-lead">Calculés par des règles fixes à partir de ce qui est imprimé sur les étiquettes.</p>
        <ul class="checks">${r.auto.map((c) => checkItem(c.label, c.status, c.detail))}</ul>
      </section>

      <section class="block">
        <h2>Examen visuel</h2>
        <p class="block-lead">Observations du modèle de vision, détail par détail.</p>
        <ul class="checks">${r.visual.map((v) => checkItem(v.zone, v.status, v.observation))}</ul>
      </section>

      ${shownLabels.length
        ? html`<section class="block">
            <h2>Ce qui a été lu sur les étiquettes</h2>
            <p class="block-lead">Comparez avec vos photos : une erreur de lecture peut fausser un contrôle.</p>
            <div class="table-wrap"><table class="read">
              <thead><tr><th scope="col"></th>${shownLabels.map(([, l]) => html`<th scope="col">${l}</th>`)}</tr></thead>
              <tbody>${fields.map(([k, l]) => {
                const vals = shownLabels.map(([s]) => (r!.labels as any)[s]?.[k] ?? null);
                if (vals.every((v) => v == null)) return "";
                return html`<tr><th scope="row">${l}</th>${vals.map((v) => html`<td>${v ?? "—"}</td>`)}</tr>`;
              })}</tbody>
            </table></div>
          </section>`
        : ""}

      <section class="block">
        <h2>Photos analysées</h2>
        <ul class="photos">${PHOTO_SLOTS.map((s) => {
          const q = r!.quality.find((x) => x.slot === s.id);
          const given = r!.slots.includes(s.id);
          return html`<li class="${given ? "" : "is-missing"}">
            ${thumbs[s.id] ? html`<img src="${thumbs[s.id]}" alt="">` : html`<span class="photo-empty" aria-hidden="true"></span>`}
            <span><strong>${s.label}</strong>${given ? (q && !q.usable ? html`<em class="q-bad">${q.issue ?? "Inutilisable"}</em>` : q?.issue ? html`<em class="q-warn">${q.issue}</em>` : html`<em class="q-ok">Exploitable</em>`) : html`<em>Non fournie</em>`}</span>
          </li>`;
        })}</ul>
        ${r.slots.length < PHOTO_SLOTS.length ? html`<p class="block-lead">Ajouter ${r.slots.includes("box") ? "les photos manquantes" : "l'étiquette de la boîte et les photos manquantes"} permet des contrôles supplémentaires. <a href="/#verifier">Refaire une analyse</a></p>` : ""}
      </section>

      <section class="block next-steps">
        <h2>Et maintenant ?</h2>
        <ul>
          <li>Demandez au vendeur une preuve d'achat (facture ou confirmation de commande d'un revendeur officiel).</li>
          <li>Sur une plateforme, payez uniquement par son système de paiement : il vous protège en cas de litige.</li>
          <li>Pour une paire chère ou rare, faites appel à un service d'authentification qui examine la paire en main.</li>
        </ul>
      </section>
      <p class="fine">Analyse ${r.model === "simulation" ? "simulée" : `réalisée avec ${r.model}`}. Les photos n'ont pas été conservées. Ce rapport est une aide à la décision et ne constitue pas un certificat d'authenticité.</p>
    </main>
    ${raw(footer())}`.html;

  root.querySelector("[data-share]")!.addEventListener("click", async () => {
    const url = `${location.origin}/rapport/${r!.id}`;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: "Rapport Pointure", url });
      else {
        await navigator.clipboard.writeText(url);
        toast("Lien copié. Le rapport reste consultable 90 jours.");
      }
    } catch {
      /* partage annulé */
    }
  });
  root.querySelector("[data-print]")!.addEventListener("click", () => window.print());
}

function checkItem(label: string, status: string, detail: string) {
  return html`<li class="check check-${status}">
    <span class="check-status">${STATUS_LABEL[status as keyof typeof STATUS_LABEL] ?? status}</span>
    <div><strong>${label}</strong><p>${detail}</p></div>
  </li>`;
}
