// Pictogrammes au trait pour guider chaque photo (dessins génériques, sans logo de marque).

const S = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"';

export const PICTOS: Record<string, string> = {
  tag: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="12" y="8" width="40" height="48" rx="3" ${S}/><path d="M19 17h26M19 24h18M19 31h22" ${S}/><path d="M19 40v9M22 40v9M26 40v9M28 40v9M32 40v9M35 40v9M39 40v9M41 40v9M45 40v9" stroke="currentColor" stroke-width="1.6"/></svg>`,
  side: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M6 44c0-6 2-12 6-16l10-2c3 4 8 7 14 8l14 3c5 1 8 4 8 7v4H6z" ${S}/><path d="M6 48h52M22 26l4 8M27 24l4 8" ${S}/></svg>`,
  box: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M6 22l26-10 26 10v24L32 56 6 46z" ${S}/><path d="M6 22l26 10 26-10M32 32v24" ${S}/><rect x="38" y="34" width="14" height="9" rx="1" transform="skewY(-21)" ${S} /></svg>`,
  insole: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 6c9 0 13 8 13 18 0 7-3 11-3 18 0 9-3 16-10 16s-10-7-10-16c0-7-3-11-3-18C19 14 23 6 32 6z" ${S}/><circle cx="32" cy="22" r="5" ${S}/></svg>`,
  heel: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 52V24c0-9 6-16 14-16s14 7 14 16v28z" ${S}/><path d="M18 46h28M26 30h12M28 36h8" ${S}/></svg>`,
  outsole: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4c10 0 15 9 15 20 0 6-3 10-3 17 0 11-4 19-12 19s-12-8-12-19c0-7-3-11-3-17C17 13 22 4 32 4z" ${S}/><path d="M24 18h16M23 25h18M24 32h16M26 44h12M27 51h10" ${S}/></svg>`,
  tag2: `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="12" width="30" height="40" rx="3" ${S}/><rect x="26" y="8" width="30" height="40" rx="3" fill="var(--surface)" stroke="currentColor" stroke-width="2.2"/><path d="M32 17h18M32 24h12M32 31h15" ${S}/></svg>`,
};
