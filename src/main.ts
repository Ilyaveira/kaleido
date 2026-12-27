import "./style.css";
import { categorieParId, categories, focus, LIBELLES_FORMAT, questions } from "./data";
import { drapeau, h } from "./dom";
import { bilan, enregistrer, journal, suivi, toutEffacer } from "./memoire";
import { rosace } from "./rosace";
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

const filtres = {
  formats: new Set<Format>(Object.keys(LIBELLES_FORMAT) as Format[]),
  categories: new Set<string>(categories.map((c) => c.id)),
  /** Focus choisis ; vide = pas de restriction. */
  focus: new Set<string>(),
};

/** Une session de jeu sans longueur fixe : on s'arrête quand on veut. */
interface Session {
  mode: "libre" | "erreurs";
  pool: Question[];
  vuesSession: Set<string>;
  resultats: { q: Question; juste: boolean }[];
}

function afficher(...contenu: (Node | string)[]): void {
  app.replaceChildren(...contenu);
  window.scrollTo({ top: 0 });
}

const garder = <T,>(n: T | null | false | undefined): n is T => n !== null && n !== false && n !== undefined;

// ───────────────────────── Accueil ─────────────────────────

function poolFiltre(): Question[] {
  return questions.filter(
    (q) =>
      filtres.formats.has(q.format) &&
      filtres.categories.has(q.categorie) &&
      (filtres.focus.size === 0 || (q.focus ?? []).some((f) => filtres.focus.has(f))),
  );
}

function aRevoir(): Question[] {
  return questions.filter((q) => suivi(q.id)?.derniereJuste === false);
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
}

/** Les focus se cumulent et peuvent tous être retirés (contrairement aux formats et thèmes). */
function basculerFocus(id: string): void {
  if (filtres.focus.has(id)) filtres.focus.delete(id);
  else filtres.focus.add(id);
  vueAccueil();
}

function vueAccueil(): void {
  const pool = poolFiltre();
  const b = bilan(questions.map((q) => q.id));
  const erreurs = aRevoir();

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
    rosace(intitule, rejouerUne),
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
      h("h2", {}, "Focus"),
      h(
        "div",
        { class: "puces" },
        focus.map((f) => {
          const n = questions.filter((q) => q.focus?.includes(f.id)).length;
          return puce(`${f.emoji} ${f.nom} · ${n}`, filtres.focus.has(f.id), () => basculerFocus(f.id), n === 0);
        }),
      ),
      h("p", { class: "aide" }, filtres.focus.size ? "Seules les questions des focus choisis seront tirées." : "Aucun focus choisi : toutes les questions des thèmes cochés."),
    ),
    h(
      "div",
      { class: "actions" },
      h(
        "button",
        { class: "principal", disabled: pool.length === 0, onclick: () => demarrer("libre", pool) },
        pool.length ? "Jouer" : "Aucune question pour ces filtres",
      ),
      h("p", { class: "aide" }, "Les questions s'enchaînent ; arrête-toi quand tu veux, chaque réponse est enregistrée."),
      erreurs.length > 0 &&
        h("button", { class: "secondaire", onclick: () => demarrer("erreurs", erreurs) }, `Revoir mes erreurs (${erreurs.length})`),
      b.vues > 0 && h("button", { class: "secondaire", onclick: () => vueHistorique("toutes") }, `Mon historique (${b.vues})`),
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
              if (confirm("Effacer toute ta progression et ton historique ?")) {
                toutEffacer();
                vueAccueil();
              }
            },
          },
          "Effacer ma progression",
        ),
    ),
  );
}

// ───────────────────────── Session de jeu ─────────────────────────

function demarrer(mode: Session["mode"], pool: Question[]): void {
  const s: Session = { mode, pool, vuesSession: new Set(), resultats: [] };
  const q = prochaine(s);
  if (q) vueQuestion(s, q);
}

/**
 * Question suivante : priorité à celles pas encore vues dans la session.
 * En mode « erreurs », la session s'arrête quand toutes ont été revues.
 * En mode libre, une fois le pool épuisé, on recommence un tour (sauf la question qu'on vient de voir).
 */
function prochaine(s: Session): Question | null {
  let candidates = s.pool.filter((q) => !s.vuesSession.has(q.id));
  if (candidates.length === 0) {
    if (s.mode === "erreurs") return null;
    const derniere = s.resultats.at(-1)?.q.id;
    s.vuesSession.clear();
    candidates = s.pool.filter((q) => q.id !== derniere);
    if (candidates.length === 0) candidates = s.pool;
  }
  return tirer(candidates, 1)[0] ?? null;
}

function vueQuestion(s: Session, q: Question): void {
  s.vuesSession.add(q.id);
  const cat = categorieParId.get(q.categorie);
  const zoneReponse = h("div", { class: "zone-reponse" });
  const zoneRetour = h("div", { class: "zone-retour" });
  const justes = s.resultats.filter((r) => r.juste).length;

  const conclure = (juste: boolean, detail: Node[]) => {
    enregistrer(q.id, juste);
    s.resultats.push({ q, juste });
    const suivante = prochaine(s);
    zoneRetour.replaceChildren(
      h("div", { class: `verdict ${juste ? "juste" : "faux"}` }, juste ? "Bonne réponse" : "Pas tout à fait"),
      ...detail,
      h(
        "div",
        { class: "actions" },
        suivante
          ? h("button", { class: "principal", onclick: () => vueQuestion(s, suivante) }, "Question suivante")
          : h("p", { class: "aide" }, "Tu as revu toutes tes erreurs."),
        h("button", { class: suivante ? "secondaire" : "principal", onclick: () => vueBilanSession(s) }, suivante ? "Arrêter là" : "Voir le bilan"),
      ),
    );
    compteur.textContent = `${s.resultats.filter((r) => r.juste).length} / ${s.resultats.length} justes`;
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

  const compteur = h("span", { class: "compteur" }, s.resultats.length ? `${justes} / ${s.resultats.length} justes` : "");

  afficher(
    h(
      "div",
      { class: "progression" },
      h("button", { class: "arreter", onclick: () => (s.resultats.length ? vueBilanSession(s) : vueAccueil()) }, "✕ Arrêter"),
      h("span", {}, `${s.mode === "erreurs" ? "Révision · " : ""}Question ${s.resultats.length + 1}`),
      compteur,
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
  // Le texte d'origine trahirait la langue, donc le pays : on ne le dévoile qu'après la réponse.
  const extrait = q.format === "devine-pays" ? blocExtrait(q, false) : null;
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
          if (extrait && q.format === "devine-pays") extrait.replaceWith(blocExtrait(q, true));
          conclure(i === q.bonneReponse, fiche(q, false));
        },
      },
      q.choix[i],
    ),
  );
  zone.replaceChildren(h("div", { class: "liste-choix" }, boutons));
  return [h("h2", { class: "enonce" }, enonce), extrait].filter(garder);
}

const VERDICTS: [QuestionVraiFaux["verdict"], string][] = [
  ["vrai", "Vrai"],
  ["faux", "Faux"],
  ["nuance", "C'est plus nuancé"],
];

function poserVraiFaux(q: QuestionVraiFaux, zone: HTMLElement, conclure: Conclure): Node[] {
  const boutons = VERDICTS.map(([val, libelle]) =>
    h(
      "button",
      {
        class: "choix",
        onclick: () => {
          boutons.forEach((b, k) => {
            b.disabled = true;
            if (VERDICTS[k][0] === q.verdict) b.classList.add("bonne");
            else if (VERDICTS[k][0] === val) b.classList.add("mauvaise");
          });
          conclure(val === q.verdict, fiche(q, false));
        },
      },
      libelle,
    ),
  );
  zone.replaceChildren(h("div", { class: "liste-choix" }, boutons));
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
          const ligne = s.closest(".association")!;
          ligne.classList.add(ok ? "bonne" : "mauvaise");
          if (!ok) ligne.append(h("span", { class: "correction" }, `→ ${r.reponse}`));
        });
        conclure(bons === lignes.length, [
          h("p", { class: "explication" }, `${bons} association(s) juste(s) sur ${lignes.length}.`),
          ...fiche(q, false),
        ]);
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

// ───────────────────────── Fiche réponse (jeu et historique) ─────────────────────────

/**
 * Tout ce qu'on apprend d'une question : réponse, explication, regards, preuves, sources.
 * `avecReponse` : afficher la bonne réponse en clair (utile dans l'historique, inutile juste après avoir joué).
 */
function fiche(q: Question, avecReponse: boolean): Node[] {
  const reponse = (texte: string) => avecReponse && h("p", { class: "bonne-reponse" }, h("strong", {}, "Réponse : "), texte);
  switch (q.format) {
    case "qcm":
      return [
        reponse(q.choix[q.bonneReponse]),
        h("p", { class: "explication" }, q.explication),
        blocRegards("Et ailleurs ?", q.ailleurs),
        blocSources(q.sources),
      ].filter(garder);
    case "devine-pays":
      return [
        reponse(q.choix[q.bonneReponse]),
        h("p", { class: "explication" }, q.explication),
        q.regards?.length ? blocRegards("Les regards", q.regards) : null,
        blocSources(q.sources),
      ].filter(garder);
    case "vrai-faux-selon":
      return [
        reponse(VERDICTS.find(([v]) => v === q.verdict)![1]),
        h("div", { class: "encadre" }, h("h3", {}, "🇫🇷 Ce qu'on entend en France"), h("p", {}, q.enFrance)),
        h("p", { class: "explication" }, q.explication),
        blocRegards("Les regards", q.regards),
        blocSources(q.sources),
      ].filter(garder);
    case "qui-dit-quoi":
      return [blocPreuves(q.preuves), blocRegards("Les récits", q.regards), blocSources(q.sources)].filter(garder);
  }
}

function blocExtrait(q: QuestionDevinePays, avecOriginal: boolean): HTMLElement {
  const original = avecOriginal && q.original ? h("span", { class: "original" }, q.original) : null;
  return h("blockquote", { class: "extrait" }, q.extrait, original);
}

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

function blocRegards(titre: string, regards: (Regard & { reponse?: string })[]): HTMLElement {
  return h(
    "section",
    { class: "regards" },
    h("h3", {}, titre),
    regards.map((r) =>
      h(
        "div",
        { class: "regard" },
        h("h4", {}, `${drapeau(r.code)} ${r.pays}`, r.reponse ? h("span", { class: "reponse-pays" }, ` → ${r.reponse}`) : null),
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

// ───────────────────────── Bilan de session ─────────────────────────

function vueBilanSession(s: Session): void {
  const score = s.resultats.filter((r) => r.juste).length;
  const n = s.resultats.length;
  afficher(
    h(
      "section",
      { class: "carte fin" },
      h("p", { class: "sur-titre" }, "Cette session"),
      h("h1", {}, `${score} / ${n}`),
      h("p", {}, n && score === n ? "Sans faute !" : "Les questions ratées reviendront plus souvent."),
      h(
        "ol",
        { class: "recap" },
        s.resultats.map((r) => h("li", { class: r.juste ? "juste" : "faux" }, `${r.juste ? "✓" : "✗"} ${intitule(r.q)}`)),
      ),
    ),
    h(
      "div",
      { class: "actions" },
      h("button", { class: "principal", onclick: () => demarrer("libre", poolFiltre()) }, "Rejouer"),
      h("button", { class: "secondaire", onclick: () => vueHistorique("toutes") }, "Mon historique"),
      h("button", { class: "secondaire", onclick: vueAccueil }, "Accueil"),
    ),
  );
}

// ───────────────────────── Historique ─────────────────────────

type FiltreHistorique = "toutes" | "reussies" | "a-revoir";

function dateCourte(iso: string): string {
  return iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "date inconnue";
}

function vueHistorique(filtre: FiltreHistorique): void {
  const vues = questions
    .map((q) => ({ q, s: suivi(q.id) }))
    .filter((x): x is { q: Question; s: NonNullable<typeof x.s> } => x.s !== undefined)
    .sort((a, b) => b.s.date.localeCompare(a.s.date));
  const visibles = vues.filter(({ s }) => (filtre === "toutes" ? true : filtre === "reussies" ? s.derniereJuste : !s.derniereJuste));
  const nbReponses = vues.reduce((acc, { s }) => acc + s.vues, 0);
  const nbJustes = vues.reduce((acc, { s }) => acc + s.justes, 0);
  const premiere = journal()[0]?.date;

  const parTheme = categories
    .map((c) => {
      const ids = questions.filter((q) => q.categorie === c.id).map((q) => q.id);
      return { c, total: ids.length, ...bilan(ids) };
    })
    .filter((t) => t.vues > 0);

  afficher(
    h(
      "div",
      { class: "progression" },
      h("button", { class: "arreter", onclick: vueAccueil }, "← Accueil"),
      h("span", {}, "Mon historique"),
      h("span", {}),
    ),
    h(
      "section",
      { class: "carte bilan" },
      h("div", {}, h("strong", {}, `${vues.length}/${questions.length}`), h("span", {}, "questions vues")),
      h("div", {}, h("strong", {}, String(nbReponses)), h("span", {}, "réponses données")),
      h("div", {}, h("strong", {}, nbReponses ? `${Math.round((100 * nbJustes) / nbReponses)} %` : "–"), h("span", {}, "réussite globale")),
    ),
    premiere ? h("p", { class: "aide" }, `Journal tenu depuis le ${dateCourte(premiere)}.`) : "",
    h(
      "section",
      { class: "carte" },
      h("h2", {}, "Par thème (dernière réponse à chaque question)"),
      h(
        "div",
        { class: "themes" },
        parTheme.map((t) =>
          h(
            "div",
            { class: "theme" },
            h("span", {}, `${t.c.emoji} ${t.c.nom}`),
            h("div", { class: "jauge", title: `${t.justes} réussies, ${t.aRevoir} à revoir, ${t.total - t.vues} jamais vues` },
              h("div", { class: "j-juste", style: `width:${(100 * t.justes) / t.total}%` }),
              h("div", { class: "j-faux", style: `width:${(100 * t.aRevoir) / t.total}%` }),
            ),
            h("span", { class: "chiffres" }, `${t.justes} ✓ · ${t.aRevoir} ✗ · ${t.total - t.vues} jamais vues`),
          ),
        ),
      ),
    ),
    h(
      "div",
      { class: "puces" },
      ([
        ["toutes", `Toutes (${vues.length})`],
        ["reussies", `Réussies (${vues.filter(({ s }) => s.derniereJuste).length})`],
        ["a-revoir", `À revoir (${vues.filter(({ s }) => !s.derniereJuste).length})`],
      ] as [FiltreHistorique, string][]).map(([f, libelle]) => puce(libelle, f === filtre, () => vueHistorique(f))),
    ),
    h(
      "div",
      { class: "historique" },
      visibles.length === 0 && h("p", { class: "aide" }, "Aucune question dans cette liste."),
      visibles.map(({ q, s }) => {
        const contenu = h("div", { class: "fiche" });
        const details = h(
          "details",
          { class: `entree ${s.derniereJuste ? "juste" : "faux"}` },
          h(
            "summary",
            {},
            h("span", { class: "marque" }, s.derniereJuste ? "✓" : "✗"),
            h(
              "span",
              { class: "titre-entree" },
              intitule(q),
              h(
                "small",
                {},
                `${categorieParId.get(q.categorie)?.emoji ?? ""} ${LIBELLES_FORMAT[q.format]} · ${s.justes}/${s.vues} juste${s.justes > 1 ? "s" : ""} · ${dateCourte(s.date)}`,
              ),
            ),
          ),
          contenu,
        );
        // La fiche n'est construite qu'à l'ouverture, pour garder la liste légère.
        details.addEventListener("toggle", () => {
          if (details.open && !contenu.hasChildNodes()) {
            contenu.append(
              ...[q.format === "devine-pays" && blocExtrait(q, true), ...fiche(q, true)].filter(garder),
              h("button", { class: "secondaire", onclick: () => rejouerUne(q) }, "Rejouer cette question"),
            );
          }
        });
        return details;
      }),
    ),
  );
}

function rejouerUne(q: Question): void {
  const s: Session = { mode: "libre", pool: poolFiltre(), vuesSession: new Set(), resultats: [] };
  vueQuestion(s, q);
}

function intitule(q: Question): string {
  switch (q.format) {
    case "qcm":
    case "qui-dit-quoi":
      return q.question;
    case "vrai-faux-selon":
      return `« ${q.affirmation} »`;
    case "devine-pays":
      return `${q.consigne} ${q.extrait}`;
  }
}

vueAccueil();

// Rend l'app installable (écran d'accueil) et jouable hors ligne.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
