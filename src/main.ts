import "./style.css";
import { categorieParId, categories, LIBELLES_FORMAT, questions } from "./data";
import { drapeau, h } from "./dom";
import { bilan, enregistrer, suivi, toutEffacer } from "./memoire";
import { melanger, tirer } from "./tirage";
import type {
  Format,
  Question,
  QuestionDevinePays,
  QuestionQcm,
  QuestionQuiDitQuoi,
  QuestionVraiFaux,
  Regard,
  Source,
  StatutPreuves,
} from "./types";

const app = document.querySelector<HTMLDivElement>("#app")!;
const TAILLE_PARTIE = 10;

const filtres = {
  formats: new Set<Format>(Object.keys(LIBELLES_FORMAT) as Format[]),
  categories: new Set<string>(categories.map((c) => c.id)),
};

interface Partie {
  questions: Question[];
  index: number;
  resultats: boolean[];
}

function afficher(...contenu: Node[]): void {
  app.replaceChildren(...contenu);
  window.scrollTo({ top: 0 });
}

// ───────────────────────── Accueil ─────────────────────────

function poolFiltre(): Question[] {
  return questions.filter((q) => filtres.formats.has(q.format) && filtres.categories.has(q.categorie));
}

function puce(libelle: string, actif: boolean, basculer: () => void, desactive = false): HTMLButtonElement {
  return h(
    "button",
    { class: `puce${actif ? " active" : ""}`, "aria-pressed": String(actif), disabled: desactive, onclick: basculer },
    libelle,
  );
}

function basculer<T>(ens: Set<T>, val: T): void {
  if (ens.has(val)) {
    if (ens.size > 1) ens.delete(val);
  } else ens.add(val);
  vueAccueil();

// Rend l'app installable (écran d'accueil) et jouable hors ligne.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
}

function vueAccueil(): void {
  const pool = poolFiltre();
  const b = bilan(questions.map((q) => q.id));
  const aRevoir = questions.filter((q) => suivi(q.id)?.derniereJuste === false);

  afficher(
    h(
      "header",
      { class: "entete" },
      h("h1", {}, "Kaléido"),
      h("p", { class: "accroche" }, "La culture générale vue d'ici… et d'ailleurs."),
    ),
    h(
      "section",
      { class: "carte bilan" },
      h("div", {}, h("strong", {}, String(questions.length)), h("span", {}, "questions")),
      h("div", {}, h("strong", {}, String(b.vues)), h("span", {}, "déjà vues")),
      h("div", {}, h("strong", {}, b.vues ? `${Math.round((100 * b.justes) / b.vues)} %` : "–"), h("span", {}, "réussite")),
    ),
    h(
      "section",
      { class: "carte" },
      h("h2", {}, "Formats"),
      h(
        "div",
        { class: "puces" },
        (Object.keys(LIBELLES_FORMAT) as Format[]).map((f) =>
          puce(LIBELLES_FORMAT[f], filtres.formats.has(f), () => basculer(filtres.formats, f)),
        ),
      ),
      h("h2", {}, "Thèmes"),
      h(
        "div",
        { class: "puces" },
        categories.map((c) => {
          const n = questions.filter((q) => q.categorie === c.id).length;
          return puce(`${c.emoji} ${c.nom} · ${n}`, filtres.categories.has(c.id), () => basculer(filtres.categories, c.id), n === 0);
        }),
      ),
    ),
    h(
      "div",
      { class: "actions" },
      h(
        "button",
        { class: "principal", disabled: pool.length === 0, onclick: () => demarrer(tirer(pool, TAILLE_PARTIE)) },
        pool.length ? `Lancer une partie (${Math.min(TAILLE_PARTIE, pool.length)} questions)` : "Aucune question pour ces filtres",
      ),
      aRevoir.length > 0 &&
        h("button", { class: "secondaire", onclick: () => demarrer(melanger(aRevoir).slice(0, TAILLE_PARTIE)) }, `Revoir mes erreurs (${aRevoir.length})`),
    ),
    h(
      "footer",
      { class: "pied" },
      h("p", {}, "Chaque regard est sourcé. Une erreur ? Les sources sont là pour vérifier."),
      b.vues > 0 &&
        h(
          "button",
          {
            class: "lien",
            onclick: () => {
              if (confirm("Effacer toute ta progression ?")) {
                toutEffacer();
                vueAccueil();

// Rend l'app installable (écran d'accueil) et jouable hors ligne.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
              }
            },
          },
          "Effacer ma progression",
        ),
    ),
  );
}

// ───────────────────────── Partie ─────────────────────────

function demarrer(liste: Question[]): void {
  vueQuestion({ questions: liste, index: 0, resultats: [] });
}

function vueQuestion(p: Partie): void {
  const q = p.questions[p.index];
  const cat = categorieParId.get(q.categorie);
  const zoneReponse = h("div", { class: "zone-reponse" });
  const zoneRetour = h("div", { class: "zone-retour" });

  const conclure = (juste: boolean, detail: Node[]) => {
    enregistrer(q.id, juste);
    p.resultats.push(juste);
    const dernier = p.index === p.questions.length - 1;
    zoneRetour.replaceChildren(
      h("div", { class: `verdict ${juste ? "juste" : "faux"}` }, juste ? "Bonne réponse" : "Pas tout à fait"),
      ...detail,
      h(
        "button",
        { class: "principal", onclick: () => (dernier ? vueFin(p) : vueQuestion({ ...p, index: p.index + 1 })) },
        dernier ? "Voir le bilan" : "Question suivante",
      ),
    );
    zoneRetour.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const corps = (() => {
    switch (q.format) {
      case "qcm":
        return poserChoix(q, q.question, zoneReponse, conclure);
      case "devine-pays":
        return poserChoix(q, q.consigne, zoneReponse, conclure);
      case "vrai-faux-selon":
        return poserVraiFaux(q, zoneReponse, conclure);
      case "qui-dit-quoi":
        return poserQuiDitQuoi(q, zoneReponse, conclure);
    }
  })();

  afficher(
    h(
      "div",
      { class: "progression" },
      h("button", { class: "lien", onclick: () => confirm("Abandonner la partie ?") && vueAccueil() }, "✕"),
      h("div", { class: "barre" }, h("div", { style: `width:${(100 * p.index) / p.questions.length}%` })),
      h("span", {}, `${p.index + 1}/${p.questions.length}`),
    ),
    h(
      "article",
      { class: "carte question" },
      h("div", { class: "meta" }, h("span", {}, `${cat?.emoji ?? ""} ${q.sousCategorie}`), h("span", { class: "format" }, LIBELLES_FORMAT[q.format])),
      ...corps,
      zoneReponse,
    ),
    zoneRetour,
  );
}

type Conclure = (juste: boolean, detail: Node[]) => void;

/** QCM et Devine le pays : un choix parmi plusieurs, ordre mélangé à chaque affichage. */
function poserChoix(q: QuestionQcm | QuestionDevinePays, enonce: string, zone: HTMLElement, conclure: Conclure): Node[] {
  const ordre = melanger(q.choix.map((_, i) => i));
  const boutons = ordre.map((i) =>
    h(
      "button",
      {
        class: "choix",
        onclick: () => {
          boutons.forEach((b, k) => {
            b.disabled = true;
            if (ordre[k] === q.bonneReponse) b.classList.add("bonne");
            else if (ordre[k] === i) b.classList.add("mauvaise");
          });
          const regards = q.format === "qcm" ? q.ailleurs : q.regards;
          conclure(i === q.bonneReponse, [
            h("p", { class: "explication" }, q.explication),
            regards?.length ? blocRegards(q.format === "qcm" ? "Et ailleurs ?" : "Les regards", regards) : null,
            blocSources(q.sources),
          ].filter((n): n is HTMLElement => n !== null));
        },
      },
      q.choix[i],
    ),
  );
  zone.replaceChildren(h("div", { class: "liste-choix" }, boutons));
  const elements: Node[] = [h("h2", { class: "enonce" }, enonce)];
  if (q.format === "devine-pays") {
    elements.push(h("blockquote", { class: "extrait" }, q.extrait, q.original ? h("span", { class: "original" }, q.original) : null));
  }
  return elements;
}

function poserVraiFaux(q: QuestionVraiFaux, zone: HTMLElement, conclure: Conclure): Node[] {
  const options: [QuestionVraiFaux["verdict"], string][] = [
    ["vrai", "Vrai"],
    ["faux", "Faux"],
    ["nuance", "C'est plus nuancé"],
  ];
  const boutons = options.map(([val, libelle]) =>
    h(
      "button",
      {
        class: "choix",
        onclick: () => {
          boutons.forEach((b, k) => {
            b.disabled = true;
            if (options[k][0] === q.verdict) b.classList.add("bonne");
            else if (options[k][0] === val) b.classList.add("mauvaise");
          });
          conclure(val === q.verdict, [
            h("div", { class: "encadre" }, h("h3", {}, "🇫🇷 Ce qu'on entend en France"), h("p", {}, q.enFrance)),
            h("p", { class: "explication" }, q.explication),
            blocRegards("Les regards", q.regards),
            blocSources(q.sources),
          ].filter((n): n is HTMLElement => n !== null));
        },
      },
      libelle,
    ),
  );
  zone.replaceChildren(h("div", { class: "liste-choix trois" }, boutons));
  return [h("p", { class: "sur-titre" }, "Vrai ou faux ?"), h("h2", { class: "enonce" }, `« ${q.affirmation} »`)];
}

function poserQuiDitQuoi(q: QuestionQuiDitQuoi, zone: HTMLElement, conclure: Conclure): Node[] {
  const reponses = melanger(q.regards.map((r) => r.reponse));
  const lignes = melanger(q.regards);
  const selects = lignes.map((r) =>
    h(
      "select",
      { "aria-label": `Réponse retenue par : ${r.pays}`, onchange: () => (valider.disabled = selects.some((s) => !s.value)) },
      h("option", { value: "" }, "Choisir…"),
      reponses.map((rep) => h("option", { value: rep }, rep)),
    ),
  );
  const valider = h(
    "button",
    {
      class: "principal",
      disabled: true,
      onclick: () => {
        valider.remove();
        let bons = 0;
        lignes.forEach((r, i) => {
          const s = selects[i];
          s.disabled = true;
          const ok = s.value === r.reponse;
          if (ok) bons++;
          s.closest(".association")!.classList.add(ok ? "bonne" : "mauvaise");
          if (!ok) s.closest(".association")!.append(h("span", { class: "correction" }, `→ ${r.reponse}`));
        });
        conclure(bons === lignes.length, [
          h("p", { class: "explication" }, `${bons} association(s) juste(s) sur ${lignes.length}.`),
          blocPreuves(q.preuves),
          blocRegards("Les récits", q.regards),
          blocSources(q.sources),
        ].filter((n): n is HTMLElement => n !== null));
      },
    },
    "Valider",
  );
  zone.replaceChildren(
    h(
      "div",
      { class: "associations" },
      lignes.map((r, i) => h("label", { class: "association" }, h("span", { class: "pays" }, `${drapeau(r.code)} ${r.pays}`), selects[i])),
    ),
    valider,
  );
  return [h("p", { class: "sur-titre" }, "Associe chaque pays à la réponse qu'il retient"), h("h2", { class: "enonce" }, q.question)];
}

// ───────────────────────── Blocs de réponse ─────────────────────────

const STATUTS: Record<StatutPreuves, { libelle: string; aide: string }> = {
  etabli: { libelle: "Établi", aide: "Les preuves convergent vers une réponse." },
  definition: { libelle: "Question de définition", aide: "Chacun a des preuves ; la réponse dépend du critère retenu." },
  debattu: { libelle: "Débattu", aide: "Les spécialistes ne s'accordent pas sur l'interprétation des preuves." },
  indetermine: { libelle: "Indéterminé", aide: "Les preuves manquent pour trancher." },
};

function blocPreuves(p: QuestionQuiDitQuoi["preuves"]): HTMLElement {
  const s = STATUTS[p.statut];
  return h(
    "section",
    { class: "encadre preuves" },
    h("h3", {}, "Et les preuves ?"),
    h("p", {}, h("span", { class: `statut statut-${p.statut}`, title: s.aide }, s.libelle), " ", h("em", {}, s.aide)),
    h("p", {}, p.texte),
    listeSources(p.sources),
  );
}

function blocRegards(titre: string, regards: Regard[]): HTMLElement {
  return h(
    "section",
    { class: "regards" },
    h("h3", {}, titre),
    regards.map((r) =>
      h(
        "div",
        { class: "regard" },
        h("h4", {}, `${drapeau(r.code)} ${r.pays}`),
        h("p", {}, r.recit),
        listeSources(r.sources),
      ),
    ),
  );
}

function listeSources(sources: Source[]): HTMLElement {
  return h(
    "ul",
    { class: "sources" },
    sources.map((s) =>
      h(
        "li",
        {},
        h("a", { href: s.url, target: "_blank", rel: "noopener noreferrer" }, s.titre),
        s.editeur ? ` — ${s.editeur}` : "",
        s.verification === "extrait" &&
          h("span", { class: "non-relue", title: "Vérifiée seulement sur l'extrait d'un moteur de recherche" }, " · non relue"),
      ),
    ),
  );
}

function blocSources(sources?: Source[]): HTMLElement | null {
  if (!sources?.length) return null;
  return h("section", { class: "pour-aller-plus-loin" }, h("h3", {}, "Pour aller plus loin"), listeSources(sources));
}

// ───────────────────────── Fin ─────────────────────────

function vueFin(p: Partie): void {
  const score = p.resultats.filter(Boolean).length;
  afficher(
    h(
      "section",
      { class: "carte fin" },
      h("h1", {}, `${score} / ${p.questions.length}`),
      h("p", {}, score === p.questions.length ? "Sans faute !" : "Les questions ratées reviendront plus souvent."),
      h(
        "ol",
        { class: "recap" },
        p.questions.map((q, i) =>
          h("li", { class: p.resultats[i] ? "juste" : "faux" }, `${p.resultats[i] ? "✓" : "✗"} ${intitule(q)}`),
        ),
      ),
    ),
    h(
      "div",
      { class: "actions" },
      h("button", { class: "principal", onclick: () => demarrer(tirer(poolFiltre(), TAILLE_PARTIE)) }, "Rejouer"),
      h("button", { class: "secondaire", onclick: vueAccueil }, "Accueil"),
    ),
  );
}

function intitule(q: Question): string {
  switch (q.format) {
    case "qcm":
    case "qui-dit-quoi":
      return q.question;
    case "vrai-faux-selon":
      return q.affirmation;
    case "devine-pays":
      return q.extrait;
  }
}

vueAccueil();

// Rend l'app installable (écran d'accueil) et jouable hors ligne.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
