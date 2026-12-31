// Vérifie que la banque de questions respecte la charte éditoriale
// (docs/charte-editoriale.md). Lancé avant chaque build : une question invalide bloque le déploiement.
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const taxonomie = JSON.parse(readFileSync(join(racine, "data/taxonomie.json"), "utf8"));
// Dossier des questions : data/questions par défaut, ou celui passé en argument.
const dossier = process.argv[2] ?? join(racine, "data/questions");

const FORMATS = ["qcm", "vrai-faux-selon", "devine-pays", "qui-dit-quoi"];
const VERDICTS = ["vrai", "faux", "nuance"];
const STATUTS = ["etabli", "definition", "debattu", "indetermine"];

const erreurs = [];
const ids = new Map();
let total = 0;

const texte = (v) => typeof v === "string" && v.trim().length > 0;

function verifierSources(sources, ou) {
  if (!Array.isArray(sources) || sources.length === 0) {
    erreurs.push(`${ou} : au moins une source est obligatoire`);
    return;
  }
  sources.forEach((s, i) => {
    if (!texte(s.titre)) erreurs.push(`${ou} : source ${i + 1} sans titre`);
    let url;
    try {
      url = new URL(s.url);
    } catch {
      erreurs.push(`${ou} : source ${i + 1}, URL invalide (${s.url})`);
      return;
    }
    if (url.protocol !== "https:") erreurs.push(`${ou} : source ${i + 1}, URL non https (${s.url})`);
    if (!["page", "extrait"].includes(s.verification))
      erreurs.push(`${ou} : source ${i + 1}, verification « page » ou « extrait » attendue`);
    if (s.consulte !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(s.consulte))
      erreurs.push(`${ou} : source ${i + 1}, date de consultation au format AAAA-MM-JJ attendue`);
  });
}

function verifierRegards(regards, ou, { min = 1, reponse = false } = {}) {
  if (!Array.isArray(regards) || regards.length < min) {
    erreurs.push(`${ou} : au moins ${min} regard(s) attendu(s)`);
    return;
  }
  regards.forEach((r, i) => {
    const lieu = `${ou}, regard ${i + 1} (${r.pays ?? "?"})`;
    if (!texte(r.pays)) erreurs.push(`${lieu} : pays manquant`);
    if (r.code !== undefined && !/^[A-Z]{2}$/.test(r.code)) erreurs.push(`${lieu} : code ISO à 2 lettres majuscules attendu`);
    if (!texte(r.recit)) erreurs.push(`${lieu} : récit manquant`);
    if (reponse && !texte(r.reponse)) erreurs.push(`${lieu} : réponse manquante`);
    verifierSources(r.sources, lieu);
  });
}

function verifierChoix(q, ou) {
  if (!Array.isArray(q.choix) || q.choix.length < 2) {
    erreurs.push(`${ou} : au moins 2 choix attendus`);
    return;
  }
  if (new Set(q.choix).size !== q.choix.length) erreurs.push(`${ou} : choix en double`);
  if (!Number.isInteger(q.bonneReponse) || q.bonneReponse < 0 || q.bonneReponse >= q.choix.length)
    erreurs.push(`${ou} : bonneReponse hors des choix`);
}

for (const fichier of readdirSync(dossier).filter((f) => f.endsWith(".json")).sort()) {
  let questions;
  try {
    questions = JSON.parse(readFileSync(join(dossier, fichier), "utf8"));
  } catch (e) {
    erreurs.push(`${fichier} : JSON illisible (${e.message})`);
    continue;
  }
  if (!Array.isArray(questions)) {
    erreurs.push(`${fichier} : un tableau de questions est attendu`);
    continue;
  }
  for (const q of questions) {
    total++;
    const ou = `${fichier} › ${q.id ?? "(sans id)"}`;
    if (!texte(q.id) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(q.id)) erreurs.push(`${ou} : id en kebab-case attendu`);
    if (ids.has(q.id)) erreurs.push(`${ou} : id déjà utilisé dans ${ids.get(q.id)}`);
    ids.set(q.id, fichier);

    if (!FORMATS.includes(q.format)) erreurs.push(`${ou} : format inconnu (${q.format})`);
    const cat = taxonomie.categories.find((c) => c.id === q.categorie);
    if (!cat) erreurs.push(`${ou} : catégorie inconnue (${q.categorie})`);
    else if (!cat.sousCategories.includes(q.sousCategorie))
      erreurs.push(`${ou} : sous-catégorie « ${q.sousCategorie} » absente de ${cat.nom}`);
    if (![1, 2, 3].includes(q.difficulte)) erreurs.push(`${ou} : difficulte 1, 2 ou 3 attendue`);
    if (q.focus !== undefined) {
      const connus = (taxonomie.focus ?? []).map((f) => f.id);
      if (!Array.isArray(q.focus) || q.focus.length === 0) erreurs.push(`${ou} : focus doit être une liste non vide`);
      else for (const f of q.focus) if (!connus.includes(f)) erreurs.push(`${ou} : focus inconnu (${f})`);
    }
    if (q.sources !== undefined) verifierSources(q.sources, `${ou} (sources générales)`);

    switch (q.format) {
      case "qcm":
        if (!texte(q.question)) erreurs.push(`${ou} : question manquante`);
        verifierChoix(q, ou);
        if (!texte(q.explication)) erreurs.push(`${ou} : explication manquante`);
        verifierRegards(q.ailleurs, ou);
        break;
      case "vrai-faux-selon":
        if (!texte(q.affirmation)) erreurs.push(`${ou} : affirmation manquante`);
        if (!texte(q.enFrance)) erreurs.push(`${ou} : champ enFrance manquant`);
        if (!VERDICTS.includes(q.verdict)) erreurs.push(`${ou} : verdict vrai, faux ou nuance attendu`);
        if (!texte(q.explication)) erreurs.push(`${ou} : explication manquante`);
        verifierRegards(q.regards, ou);
        break;
      case "devine-pays":
        if (!texte(q.consigne) || !texte(q.extrait)) erreurs.push(`${ou} : consigne et extrait obligatoires`);
        verifierChoix(q, ou);
        if (!texte(q.explication)) erreurs.push(`${ou} : explication manquante`);
        if (q.regards !== undefined) verifierRegards(q.regards, ou);
        if (!q.regards?.length && !q.sources?.length) erreurs.push(`${ou} : aucune source (regards ou sources générales)`);
        break;
      case "qui-dit-quoi": {
        if (!texte(q.question)) erreurs.push(`${ou} : question manquante`);
        verifierRegards(q.regards, ou, { min: 2, reponse: true });
        const reponses = (q.regards ?? []).map((r) => r.reponse);
        if (new Set(reponses).size !== reponses.length) erreurs.push(`${ou} : deux pays ont la même réponse, l'association serait ambiguë`);
        if (!q.preuves || !STATUTS.includes(q.preuves.statut)) erreurs.push(`${ou} : preuves.statut invalide`);
        else {
          if (!texte(q.preuves.texte)) erreurs.push(`${ou} : preuves.texte manquant`);
          verifierSources(q.preuves.sources, `${ou} (preuves)`);
        }
        break;
      }
    }
  }
}

if (erreurs.length) {
  console.error(`✗ ${erreurs.length} erreur(s) dans la banque de questions :\n- ${erreurs.join("\n- ")}`);
  process.exit(1);
}
console.log(`✓ ${total} questions valides.`);
