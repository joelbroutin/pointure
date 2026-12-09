import "@fontsource-variable/archivo/wdth.css";
import "./style.css";
import { homePage } from "./pages/home";
import { reportPage } from "./pages/report";
import { html } from "./ui";

const root = document.getElementById("app")!;

export function navigate(path: string, state?: unknown) {
  history.pushState(state ?? null, "", path);
  render();
}

function render() {
  window.scrollTo(0, 0);
  const path = location.pathname.replace(/\/+$/, "") || "/";
  const m = path.match(/^\/rapport\/([a-f0-9]{16})$/);
  if (path === "/") return homePage(root);
  if (m) return reportPage(root, m[1], history.state);
  root.innerHTML = html`<main class="wrap notfound"><h1>Cette page n'existe pas.</h1><p><a href="/">Vérifier une paire</a></p></main>`.html;
}

document.addEventListener("click", (e) => {
  const a = (e.target as Element).closest("a") as HTMLAnchorElement | null;
  if (!a || a.target || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || url.pathname.startsWith("/api/") || url.hash) return;
  e.preventDefault();
  navigate(url.pathname);
});
window.addEventListener("popstate", render);
render();
