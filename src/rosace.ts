// La rosace : chaque question réussie pose un éclat de verre coloré.
// Deux rangements : par thème (un pétale par catégorie) ou par vision du monde
// (un pétale par région, un éclat par regard, la France au cœur).
import { categories, questions } from "./data";
import { drapeau, h } from "./dom";
import { suivi } from "./memoire";
import { REGIONS, regionDe } from "./regions";
import type { Question, Regard } from "./types";

export type Rangement = "theme" | "region";

/** Couleur de verre de chaque catégorie, dans l'ordre de la taxonomie. */
const COULEURS: Record<string, string> = {
  sport: "#ff6b5b",
  arts: "#ffb74a",
  divertissement: "#ffe45c",
  histoire: "#c06bff",
  geographie: "#3fd6a0",
  gastronomie: "#ff8fc8",
  science: "#4ab8ff",
  societe: "#9aa8ff",
};

const NOMS_REGIONS_COURTS = REGIONS.map((r) => r.court);
const CLE = "kaleido:rosace";

/** Nombres pseudo-aléatoires stables, tirés de l'id : la rosace ne bouge pas d'une visite à l'autre. */
function graine(texte: string): () => number {
  let x = 2166136261;
  for (const c of texte) x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  return () => {
    x = Math.imul(x ^ (x >>> 15), 2246822507);
    x = Math.imul(x ^ (x >>> 13), 3266489909);
    return ((x ^= x >>> 16) >>> 0) / 4294967296;
  };
}

function regardsDe(q: Question): Regard[] {
  switch (q.format) {
    case "qcm":
      return q.ailleurs;
    case "devine-pays":
      return q.regards ?? [];
    default:
      return q.regards;
  }
}

/** Un éclat : une question (rangement par thème) ou un de ses regards (rangement par région). */
interface Eclat {
  q: Question;
  /** Pays du regard, ou null pour l'éclat principal de la question. */
  regard: Regard | null;
  principal: boolean;
  forme: number;
  taille: number;
  /** Position en coordonnées polaires normalisées : rayon (0 à 1), angle dans le demi-pétale (0 à 1). */
  theme: { petale: number; r: number; t: number };
  region: { petale: number; r: number; t: number; centre?: number };
}

interface Modele {
  eclats: Eclat[];
  liens: Map<string, Set<string>>;
}

let modele: Modele | null = null;

/**
 * Liens entre questions : elles se suivent dans une même sous-catégorie (de la plus facile à la plus difficile)
 * et dans un même focus, qui peut traverser les catégories.
 */
function construireLiens(): Map<string, Set<string>> {
  const liens = new Map<string, Set<string>>(questions.map((q) => [q.id, new Set<string>()]));
  const relier = (groupe: Question[]) => {
    const tri = [...groupe].sort((a, b) => a.difficulte - b.difficulte || a.id.localeCompare(b.id));
    for (let i = 1; i < tri.length; i++) {
      liens.get(tri[i - 1].id)!.add(tri[i].id);
      liens.get(tri[i].id)!.add(tri[i - 1].id);
    }
  };
  const groupes = new Map<string, Question[]>();
  for (const q of questions) {
    const cles = [`sc:${q.categorie}:${q.sousCategorie}`, ...(q.focus ?? []).map((f) => `focus:${f}`)];
    for (const k of cles) groupes.set(k, [...(groupes.get(k) ?? []), q]);
  }
  groupes.forEach(relier);
  return liens;
}

function construire(): Modele {
  const eclats: Eclat[] = [];
  // Rangement par thème : sous-catégories en bandes angulaires, difficulté en anneaux.
  const placeTheme = new Map<string, Eclat["theme"]>();
  categories.forEach((c, ci) => {
    const qs = questions.filter((q) => q.categorie === c.id);
    const sc = c.sousCategories.filter((s) => qs.some((q) => q.sousCategorie === s));
    for (const q of qs) {
      const g = graine(q.id + ":t");
      const bande = Math.max(0, sc.indexOf(q.sousCategorie));
      placeTheme.set(q.id, {
        petale: ci,
        r: 0.17 + 0.27 * (q.difficulte - 1 + 0.15 + 0.7 * g()),
        t: 0.08 + 0.84 * ((bande + 0.15 + 0.7 * g()) / Math.max(1, sc.length)),
      });
    }
  });
  // Rangement par région : pays en bandes angulaires (du plus cité au moins cité), difficulté en anneaux.
  const parRegion = REGIONS.map(() => new Map<string, number>());
  for (const q of questions)
    for (const r of regardsDe(q)) {
      const ri = regionDe(r);
      if (ri >= 0) parRegion[ri].set(cleRegard(r), (parRegion[ri].get(cleRegard(r)) ?? 0) + 1);
    }
  const bandes = parRegion.map((m) => {
    const tri = [...m.entries()].sort((a, b) => b[1] - a[1]);
    const total = tri.reduce((s, [, n]) => s + n, 0);
    let acc = 0;
    const res = new Map<string, [number, number]>();
    for (const [k, n] of tri) {
      res.set(k, [acc / total, (acc + n) / total]);
      acc += n;
    }
    return res;
  });

  for (const q of questions) {
    const g = graine(q.id);
    const forme = g();
    const taille = g();
    const theme = placeTheme.get(q.id)!;
    const regards = regardsDe(q).filter((r, i, t) => t.findIndex((x) => cleRegard(x) === cleRegard(r)) === i);
    if (regards.length === 0) {
      eclats.push({ q, regard: null, principal: true, forme, taille, theme, region: { petale: -1, r: 0.1, t: 0, centre: g() } });
      continue;
    }
    regards.forEach((r, i) => {
      const gr = graine(q.id + ":" + cleRegard(r));
      const ri = regionDe(r);
      let region: Eclat["region"];
      if (ri < 0) region = { petale: -1, r: r.code === "FR" ? 0.03 + 0.08 * gr() : 0.11 + 0.03 * gr(), t: 0, centre: gr() };
      else {
        const [b0, b1] = bandes[ri].get(cleRegard(r))!;
        region = { petale: ri, r: 0.17 + 0.27 * (q.difficulte - 1 + 0.15 + 0.7 * gr()), t: 0.06 + 0.88 * (b0 + (b1 - b0) * gr()) };
      }
      eclats.push({ q, regard: r, principal: i === 0, forme, taille, theme, region });
    });
  }
  return { eclats, liens: construireLiens() };
}

function cleRegard(r: Regard): string {
  return r.code ?? r.pays;
}

// ───────────────────────── Dessin ─────────────────────────

type Etat = "reussie" | "proposee" | "a-revoir" | "cachee";

function etatDe(q: Question, liens: Map<string, Set<string>>): Etat {
  const s = suivi(q.id);
  if (s?.derniereJuste) return "reussie";
  if (s) return "a-revoir";
  for (const id of liens.get(q.id) ?? []) if (suivi(id)?.derniereJuste) return "proposee";
  // Pour commencer : les questions faciles sont proposées d'emblée.
  if (q.difficulte === 1 && ![...questions].some((x) => suivi(x.id)?.derniereJuste)) return "proposee";
  return "cachee";
}

function position(e: Eclat, rangement: Rangement, R: number, miroir: 1 | -1): [number, number] {
  if (rangement === "theme") {
    const a = Math.PI / categories.length;
    const an = e.theme.petale * 2 * a - Math.PI / 2 + miroir * e.theme.t * a;
    return [e.theme.r * R * Math.cos(an), e.theme.r * R * Math.sin(an)];
  }
  const p = e.region;
  if (p.petale < 0) {
    const an = (p.centre ?? 0) * 2 * Math.PI + (miroir < 0 ? Math.PI : 0);
    return [p.r * R * Math.cos(an), p.r * R * Math.sin(an)];
  }
  const a = Math.PI / REGIONS.length;
  const an = p.petale * 2 * a - Math.PI / 2 + miroir * p.t * a;
  return [p.r * R * Math.cos(an), p.r * R * Math.sin(an)];
}

function trace(g: CanvasRenderingContext2D, x: number, y: number, z: number, forme: number): void {
  g.beginPath();
  for (let v = 0; v < 5; v++) {
    const an = forme * 6 + v * 1.256;
    const l = z * (0.6 + 0.5 * ((forme * (v + 3)) % 1));
    g.lineTo(x + l * Math.cos(an), y + l * Math.sin(an));
  }
  g.closePath();
}

function alpha(hex: string, a: number): string {
  return hex + Math.round(a * 255).toString(16).padStart(2, "0");
}

interface Vue {
  canvas: HTMLCanvasElement;
  rangement: Rangement;
  /** Avancement de la bascule entre rangements, de 0 à 1. */
  bascule: number;
  choisi: Eclat | null;
}

function dessiner(v: Vue): void {
  const m = (modele ??= construire());
  const c = v.canvas;
  const s = c.clientWidth;
  if (!s) return;
  const d = window.devicePixelRatio || 1;
  c.width = Math.round(s * d);
  c.height = Math.round(s * d);
  const g = c.getContext("2d")!;
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, s, s);
  const R = s / 2 - 6;
  const e = v.bascule < 1 ? v.bascule * v.bascule * (3 - 2 * v.bascule) : 1;
  const versRegion = v.rangement === "region";
  const k = versRegion ? e : 1 - e; // 0 = thème, 1 = région
  const etats = new Map(questions.map((q) => [q.id, etatDe(q, m.liens)]));

  g.save();
  g.translate(s / 2, s / 2);
  // Repères discrets : anneaux de difficulté et séparations des pétales.
  const nb = k < 0.5 ? categories.length : REGIONS.length;
  g.strokeStyle = "#ffffff12";
  g.lineWidth = 1;
  for (const r of [0.44, 0.71]) {
    g.beginPath();
    g.arc(0, 0, R * r, 0, 2 * Math.PI);
    g.stroke();
  }
  for (let i = 0; i < nb; i++) {
    const an = ((i + 0.5) * 2 * Math.PI) / nb - Math.PI / 2;
    g.beginPath();
    g.moveTo(R * 0.15 * Math.cos(an), R * 0.15 * Math.sin(an));
    g.lineTo(R * Math.cos(an), R * Math.sin(an));
    g.stroke();
  }

  const pos = (el: Eclat, mi: 1 | -1): [number, number] => {
    const a = position(el, "theme", R, mi);
    const b = position(el, "region", R, mi);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };

  for (const el of m.eclats) {
    // En rangement par thème, une question = un éclat ; les regards supplémentaires apparaissent en glissant vers les régions.
    const opacite = el.principal ? 1 : k;
    if (opacite <= 0) continue;
    const etat = etats.get(el.q.id)!;
    if (etat === "cachee") continue;
    const coul = COULEURS[el.q.categorie] ?? "#ffffff";
    const z = R * (0.035 + 0.035 * el.taille) * (1 + (el.q.difficulte - 1) * 0.15) * (1 - 0.3 * k);
    g.globalAlpha = opacite;
    for (const mi of [1, -1] as const) {
      const [x, y] = pos(el, mi);
      if (etat === "reussie") {
        g.globalCompositeOperation = "lighter";
        g.fillStyle = alpha(coul, 0.5);
        trace(g, x, y, z, el.forme);
        g.fill();
        g.globalCompositeOperation = "source-over";
      } else {
        g.setLineDash(etat === "proposee" ? [3, 3] : []);
        g.strokeStyle = etat === "proposee" ? alpha(coul, 0.75) : "#ff8a7a45";
        g.lineWidth = etat === "proposee" ? 1.2 : 0.8;
        trace(g, x, y, z, el.forme);
        g.stroke();
        g.setLineDash([]);
      }
      if (v.choisi && v.choisi.q === el.q) {
        g.strokeStyle = "#ffffff";
        g.lineWidth = 2;
        trace(g, x, y, z, el.forme);
        g.stroke();
      }
    }
  }
  g.globalAlpha = 1;

  // Fils dorés : en thème, liens entre questions réussies d'un même pétale (tous les liens de l'éclat touché) ;
  // en région, les regards d'une même question, quand on en touche un.
  if (v.bascule >= 1) {
    const principal = new Map(m.eclats.filter((x) => x.principal).map((x) => [x.q.id, x]));
    if (!versRegion) {
      const vus = new Set<string>();
      for (const [id, voisins] of m.liens)
        for (const autre of voisins) {
          const cle = id < autre ? id + "|" + autre : autre + "|" + id;
          if (vus.has(cle)) continue;
          vus.add(cle);
          const a = principal.get(id)!;
          const b = principal.get(autre)!;
          const touche = v.choisi && (v.choisi.q.id === id || v.choisi.q.id === autre);
          const actif = etats.get(id) === "reussie" && etats.get(autre) === "reussie" && a.q.categorie === b.q.categorie;
          if (!actif && !touche) continue;
          g.strokeStyle = touche ? "#fff6d8" : "#ffe9b866";
          g.lineWidth = touche ? 2 : 0.8;
          for (const mi of [1, -1] as const) {
            const [x1, y1] = position(a, "theme", R, mi);
            const [x2, y2] = position(b, "theme", R, mi);
            g.beginPath();
            g.moveTo(x1, y1);
            if (a.q.categorie !== b.q.categorie) g.quadraticCurveTo(0, 0, x2, y2);
            else g.lineTo(x2, y2);
            g.stroke();
          }
        }
    } else if (v.choisi) {
      const memes = m.eclats.filter((x) => x.q === v.choisi!.q);
      g.strokeStyle = "#fff6d8";
      g.lineWidth = 1.6;
      for (let i = 0; i < memes.length; i++)
        for (let j = i + 1; j < memes.length; j++) {
          const [x1, y1] = position(memes[i], "region", R, 1);
          const [x2, y2] = position(memes[j], "region", R, 1);
          g.beginPath();
          g.moveTo(x1, y1);
          g.quadraticCurveTo((x1 + x2) * 0.2, (y1 + y2) * 0.2, x2, y2);
          g.stroke();
        }
    }
  }
  g.restore();

  // Étiquettes des pétales.
  if (v.bascule >= 1) {
    const noms = versRegion ? NOMS_REGIONS_COURTS : categories.map((c) => c.nom.split(" / ")[0]);
    g.font = "600 12px system-ui, sans-serif";
    g.textAlign = "center";
    g.lineWidth = 4;
    g.strokeStyle = "#0b0a10";
    g.fillStyle = "#d8d2ee";
    noms.forEach((nom, i) => {
      const an = (i * 2 * Math.PI) / noms.length - Math.PI / 2;
      const x = Math.min(s - 58, Math.max(58, s / 2 + (R - 14) * Math.cos(an)));
      const y = s / 2 + (R - 14) * Math.sin(an) + 4;
      const coupe = nom.length > 14 ? nom.indexOf(" ", 7) : -1;
      const lignes = coupe > 0 ? [nom.slice(0, coupe), nom.slice(coupe + 1)] : [nom];
      lignes.forEach((l, li) => {
        const yy = y + li * 14 - (lignes.length - 1) * 7;
        g.strokeText(l, x, yy);
        g.fillText(l, x, yy);
      });
    });
    if (versRegion) {
      g.fillStyle = "#ffffff";
      g.strokeText("France", s / 2, s / 2 + 4);
      g.fillText("France", s / 2, s / 2 + 4);
    }
  }
}

function eclatSous(v: Vue, x: number, y: number): Eclat | null {
  const m = (modele ??= construire());
  const s = v.canvas.clientWidth;
  const R = s / 2 - 6;
  let meilleur: Eclat | null = null;
  let dist = Infinity;
  for (const el of m.eclats) {
    if (v.rangement === "theme" && !el.principal) continue;
    if (etatDe(el.q, m.liens) === "cachee") continue;
    for (const mi of [1, -1] as const) {
      const [px, py] = position(el, v.rangement, R, mi);
      const d = Math.hypot(px - x, py - y);
      if (d < dist) {
        dist = d;
        meilleur = el;
      }
    }
  }
  return dist < R * 0.08 ? meilleur : null;
}

// ───────────────────────── Composant ─────────────────────────

function lireRangement(): Rangement {
  try {
    return localStorage.getItem(CLE) === "region" ? "region" : "theme";
  } catch {
    return "theme";
  }
}

/**
 * La rosace avec sa bascule de rangement et le détail de l'éclat touché.
 * `intitule` donne le texte d'une question ; `jouer` relance une question.
 */
export function rosace(intitule: (q: Question) => string, jouer: (q: Question) => void): HTMLElement {
  modele = null; // la progression a pu changer depuis le dernier affichage
  const canvas = h("canvas", { class: "rosace-toile", role: "img", "aria-label": "Rosace des questions réussies" });
  const v: Vue = { canvas, rangement: lireRangement(), bascule: 1, choisi: null };
  const detail = h("div", { class: "rosace-detail" });
  const legende = h("p", { class: "aide" });
  const boutons = (["theme", "region"] as Rangement[]).map((r) =>
    h(
      "button",
      { class: `puce${v.rangement === r ? " active" : ""}`, "aria-pressed": String(v.rangement === r), onclick: () => changer(r) },
      r === "theme" ? "Par thème" : "Par vision du monde",
    ),
  );

  const majLegende = () => {
    const n = questions.filter((q) => suivi(q.id)?.derniereJuste).length;
    legende.textContent =
      v.rangement === "theme"
        ? `${n} éclat${n > 1 ? "s" : ""} sur ${questions.length}. Pointillés : questions proposées ensuite. Plus l'éclat est loin du centre, plus la question est difficile.`
        : `Chaque regard devient un éclat, rangé dans la région du pays qui le porte ; la France est au cœur.`;
  };

  const changer = (r: Rangement) => {
    if (r === v.rangement) return;
    v.rangement = r;
    v.choisi = null;
    detail.replaceChildren();
    try {
      localStorage.setItem(CLE, r);
    } catch {
      // Préférence non enregistrée : sans gravité.
    }
    boutons.forEach((b, i) => {
      const actif = (i === 0 ? "theme" : "region") === r;
      b.classList.toggle("active", actif);
      b.setAttribute("aria-pressed", String(actif));
    });
    majLegende();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      v.bascule = 1;
      dessiner(v);
      return;
    }
    v.bascule = 0;
    const debut = performance.now();
    const pas = (t: number) => {
      v.bascule = Math.min(1, (t - debut) / 900);
      dessiner(v);
      if (v.bascule < 1) requestAnimationFrame(pas);
    };
    requestAnimationFrame(pas);
  };

  canvas.addEventListener("click", (ev) => {
    const b = canvas.getBoundingClientRect();
    const el = eclatSous(v, ev.clientX - b.left - b.width / 2, ev.clientY - b.top - b.height / 2);
    v.choisi = el;
    dessiner(v);
    if (!el) {
      detail.replaceChildren();
      return;
    }
    const s = suivi(el.q.id);
    const etat = s?.derniereJuste ? "Réussie" : s ? "À revoir" : "Proposée";
    const cat = categories.find((c) => c.id === el.q.categorie);
    detail.replaceChildren(
      h(
        "p",
        { class: "rosace-meta" },
        `${cat?.emoji ?? ""} ${el.q.sousCategorie} · niveau ${el.q.difficulte} · ${etat}`,
        v.rangement === "region" && el.regard ? ` · regard : ${drapeau(el.regard.code)} ${el.regard.pays}` : "",
      ),
      h("p", { class: "rosace-titre" }, intitule(el.q)),
      h("button", { class: "secondaire", onclick: () => jouer(el.q) }, s ? "Rejouer cette question" : "Jouer cette question"),
    );
  });

  const obs = new ResizeObserver(() => dessiner(v));
  obs.observe(canvas);
  majLegende();

  return h(
    "section",
    { class: "carte rosace" },
    h("h2", {}, "Ma rosace"),
    h("div", { class: "puces" }, boutons),
    canvas,
    legende,
    detail,
  );
}
