type Enfant = Node | string | null | undefined | false;
type Attributs = Record<string, string | boolean | ((e: Event) => void)>;

/** Petit utilitaire de création d'éléments, sans innerHTML. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attributs = {},
  ...enfants: (Enfant | Enfant[])[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [cle, val] of Object.entries(attrs)) {
    if (typeof val === "function") el.addEventListener(cle.replace(/^on/, ""), val);
    else if (val === true) el.setAttribute(cle, "");
    else if (val !== false) el.setAttribute(cle, val);
  }
  for (const e of enfants.flat()) if (e !== null && e !== undefined && e !== false) el.append(e);
  return el;
}

/** Drapeau emoji à partir d'un code ISO 3166-1 alpha-2. */
export function drapeau(code?: string): string {
  if (!code) return "🌐";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}
