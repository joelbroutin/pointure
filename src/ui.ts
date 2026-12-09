// Petits utilitaires d'interface, sans framework.

export function esc(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Gabarit HTML : les valeurs interpolées sont échappées, sauf celles marquées raw(). */
export class Raw {
  constructor(public html: string) {}
  toString() {
    return this.html;
  }
}
export const raw = (s: string) => new Raw(s);

export function html(strings: TemplateStringsArray, ...values: unknown[]): Raw {
  let out = "";
  strings.forEach((s, i) => {
    out += s;
    if (i < values.length) {
      const v = values[i];
      if (v instanceof Raw) out += v.html;
      else if (Array.isArray(v)) out += v.map((x) => (x instanceof Raw ? x.html : esc(x))).join("");
      else if (v === false || v == null) out += "";
      else out += esc(v);
    }
  });
  return new Raw(out);
}

export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
export const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll(sel)] as T[];

export function on(root: ParentNode, sel: string, event: string, fn: (el: HTMLElement, e: Event) => void) {
  root.addEventListener(event, (e) => {
    const el = (e.target as Element).closest(sel) as HTMLElement | null;
    if (el && (root as Element).contains?.(el) !== false) fn(el, e);
  });
}


let toastTimer = 0;
export function toast(message: string, kind: "ok" | "error" = "ok") {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.setAttribute("role", "status");
    document.body.append(el);
  }
  el.textContent = message;
  el.className = `toast toast-${kind} is-visible`;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el!.classList.remove("is-visible"), 3800);
}

export function setTitle(t: string) {
  document.title = t ? `${t} · Pointure` : "Pointure · Vérifiez une paire de baskets avant de l'acheter";
}

export const fmtDate = (t: number) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(t));
