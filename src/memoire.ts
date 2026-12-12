// Progression enregistrée sur l'appareil (localStorage). Rien n'est envoyé ailleurs.
const CLE = "kaleido:v2";
const CLE_V1 = "kaleido:v1";

export interface Suivi {
  vues: number;
  justes: number;
  derniereJuste: boolean;
  /** Date ISO de la dernière réponse ; vide pour les réponses antérieures au journal. */
  date: string;
}

/** Une réponse donnée, horodatée : le journal complet de l'historique. */
export interface Reponse {
  id: string;
  juste: boolean;
  date: string;
}

interface Memoire {
  suivis: Record<string, Suivi>;
  journal: Reponse[];
}

function lire(): Memoire {
  try {
    const v2 = localStorage.getItem(CLE);
    if (v2) return JSON.parse(v2) as Memoire;
    // Migration depuis la v1, qui ne gardait que des compteurs par question.
    const v1 = localStorage.getItem(CLE_V1);
    if (v1) return { suivis: JSON.parse(v1) as Record<string, Suivi>, journal: [] };
  } catch {
    // Données illisibles : on repart de zéro plutôt que de bloquer l'app.
  }
  return { suivis: {}, journal: [] };
}

let memoire = lire();

function sauver(): void {
  localStorage.setItem(CLE, JSON.stringify(memoire));
  localStorage.removeItem(CLE_V1);
}

export function suivi(id: string): Suivi | undefined {
  return memoire.suivis[id];
}

export function journal(): readonly Reponse[] {
  return memoire.journal;
}

export function enregistrer(id: string, juste: boolean): void {
  const date = new Date().toISOString();
  const s = memoire.suivis[id] ?? { vues: 0, justes: 0, derniereJuste: false, date: "" };
  memoire.suivis[id] = { vues: s.vues + 1, justes: s.justes + (juste ? 1 : 0), derniereJuste: juste, date };
  memoire.journal.push({ id, juste, date });
  sauver();
}

export function toutEffacer(): void {
  memoire = { suivis: {}, journal: [] };
  localStorage.removeItem(CLE);
  localStorage.removeItem(CLE_V1);
}

/** Bilan sur un ensemble de questions, d'après la dernière réponse à chacune. */
export function bilan(ids: string[]): { vues: number; justes: number; aRevoir: number } {
  let vues = 0;
  let justes = 0;
  let aRevoir = 0;
  for (const id of ids) {
    const s = memoire.suivis[id];
    if (!s) continue;
    vues++;
    if (s.derniereJuste) justes++;
    else aRevoir++;
  }
  return { vues, justes, aRevoir };
}
