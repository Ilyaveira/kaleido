// Modèle de données des questions de Kaléido.
// La charte éditoriale (docs/charte-editoriale.md) fixe les règles de contenu ;
// scripts/validate.mjs les vérifie avant chaque build.

export interface Source {
  titre: string;
  editeur?: string;
  url: string;
  /** Date de consultation, AAAA-MM-JJ. */
  consulte?: string;
  /**
   * Comment l'affirmation a été contrôlée :
   * - page : la page a été lue ;
   * - extrait : seul l'extrait d'un moteur de recherche a été lu (à relire avant de s'y fier).
   */
  verification: "page" | "extrait";
}

/** Ce que dit un pays (ou une zone) sur le sujet de la question. */
export interface Regard {
  pays: string;
  /** Code ISO 3166-1 alpha-2, pour afficher le drapeau. Absent pour une zone (ex. « Monde arabe »). */
  code?: string;
  recit: string;
  sources: Source[];
}

export type Format = "qcm" | "vrai-faux-selon" | "devine-pays" | "qui-dit-quoi";

interface QuestionBase {
  id: string;
  format: Format;
  categorie: string;
  sousCategorie: string;
  difficulte: 1 | 2 | 3;
  /** Focus transversaux (data/taxonomie.json, clé focus) : une question peut en avoir plusieurs. */
  focus?: string[];
  /** Pour en savoir plus (sources générales, en plus de celles des regards). */
  sources?: Source[];
}

/** QCM classique, suivi d'un éclairage « Et ailleurs ? ». */
export interface QuestionQcm extends QuestionBase {
  format: "qcm";
  question: string;
  choix: string[];
  bonneReponse: number;
  explication: string;
  ailleurs: Regard[];
}

/** Une affirmation présentée comme un fait en France, confrontée aux autres récits. */
export interface QuestionVraiFaux extends QuestionBase {
  format: "vrai-faux-selon";
  affirmation: string;
  /** Comment l'affirmation circule en France. */
  enFrance: string;
  verdict: "vrai" | "faux" | "nuance";
  explication: string;
  regards: Regard[];
}

/** On montre un extrait ou un nom ; il faut deviner de quel pays vient ce regard. */
export interface QuestionDevinePays extends QuestionBase {
  format: "devine-pays";
  consigne: string;
  extrait: string;
  /** Texte en langue et écriture d'origine, avec translittération si besoin. */
  original?: string;
  choix: string[];
  bonneReponse: number;
  explication: string;
  regards?: Regard[];
}

/**
 * Statut des preuves pour la « vraie » réponse (catégories mutuellement exclusives) :
 * - etabli : les preuves convergent vers une réponse ;
 * - definition : chaque prétendant a des preuves, la réponse dépend du critère retenu ;
 * - debattu : les spécialistes sont en désaccord sur l'interprétation des preuves ;
 * - indetermine : les preuves manquent pour trancher.
 */
export type StatutPreuves = "etabli" | "definition" | "debattu" | "indetermine";

/** Plusieurs pays, plusieurs réponses : il faut associer chaque pays à sa réponse. */
export interface QuestionQuiDitQuoi extends QuestionBase {
  format: "qui-dit-quoi";
  question: string;
  /** Chaque regard porte la réponse que retient ce pays (champ `reponse`). */
  regards: (Regard & { reponse: string })[];
  preuves: {
    statut: StatutPreuves;
    texte: string;
    sources: Source[];
  };
}

export type Question = QuestionQcm | QuestionVraiFaux | QuestionDevinePays | QuestionQuiDitQuoi;

export interface Focus {
  id: string;
  emoji: string;
  nom: string;
}

export interface Categorie {
  id: string;
  emoji: string;
  nom: string;
  sousCategories: string[];
}
