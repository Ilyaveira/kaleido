import taxonomie from "../data/taxonomie.json";
import type { Categorie, Focus, Question } from "./types";

// Tous les fichiers de data/questions/ sont fusionnés au build.
const fichiers = import.meta.glob<Question[]>("../data/questions/*.json", { eager: true, import: "default" });

export const questions: Question[] = Object.values(fichiers).flat();
export const categories: Categorie[] = taxonomie.categories;
export const focus: Focus[] = taxonomie.focus;

export const categorieParId = new Map(categories.map((c) => [c.id, c]));

export const LIBELLES_FORMAT: Record<Question["format"], string> = {
  qcm: "QCM + éclairage",
  "vrai-faux-selon": "Vrai ou faux… selon qui ?",
  "devine-pays": "Devine le pays",
  "qui-dit-quoi": "Qui dit quoi ?",
};
