// Progression enregistrée sur l'appareil (localStorage). Rien n'est envoyé ailleurs.
const CLE = "kaleido:v1";

export interface Suivi {
  vues: number;
  justes: number;
  derniereJuste: boolean;
  date: string;
}

type Memoire = Record<string, Suivi>;

function lire(): Memoire {
  try {
    return JSON.parse(localStorage.getItem(CLE) ?? "{}") as Memoire;
  } catch {
    return {};
  }
}

let memoire = lire();

export function suivi(id: string): Suivi | undefined {
  return memoire[id];
}

export function enregistrer(id: string, juste: boolean): void {
  const s = memoire[id] ?? { vues: 0, justes: 0, derniereJuste: false, date: "" };
  memoire[id] = {
    vues: s.vues + 1,
    justes: s.justes + (juste ? 1 : 0),
    derniereJuste: juste,
    date: new Date().toISOString(),
  };
  localStorage.setItem(CLE, JSON.stringify(memoire));
}

export function toutEffacer(): void {
  memoire = {};
  localStorage.removeItem(CLE);
}

export function bilan(ids: string[]): { vues: number; justes: number; aRevoir: number } {
  let vues = 0;
  let justes = 0;
  let aRevoir = 0;
  for (const id of ids) {
    const s = memoire[id];
    if (!s) continue;
    vues++;
    if (s.derniereJuste) justes++;
    else aRevoir++;
  }
  return { vues, justes, aRevoir };
}
