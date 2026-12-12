import { suivi } from "./memoire";
import type { Question } from "./types";

export function melanger<T>(t: T[]): T[] {
  const r = [...t];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/** Poids de tirage : priorité aux questions ratées, puis aux inédites, puis aux moins maîtrisées. */
function poids(q: Question): number {
  const s = suivi(q.id);
  if (!s) return 3;
  if (!s.derniereJuste) return 4;
  return 1 / (1 + s.justes);
}

/** Tirage pondéré sans remise. */
export function tirer(pool: Question[], n: number): Question[] {
  const restants = [...pool];
  const choisies: Question[] = [];
  while (choisies.length < n && restants.length) {
    const total = restants.reduce((acc, q) => acc + poids(q), 0);
    let x = Math.random() * total;
    let i = 0;
    while (i < restants.length - 1 && (x -= poids(restants[i])) > 0) i++;
    choisies.push(restants.splice(i, 1)[0]);
  }
  return choisies;
}
