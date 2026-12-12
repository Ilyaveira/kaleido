# Charte éditoriale de Kaléido

Kaléido confronte les récits : une même question, plusieurs regards nationaux. Le risque principal est d'**inventer** ou de **caricaturer** ce que « pense » un pays. Ces règles s'appliquent à toute question ajoutée. Celles qui sont marquées ✅ sont vérifiées automatiquement par `npm run validate`, qui bloque le déploiement en cas d'erreur.

## 1. Sources

- ✅ Chaque regard (ce que dit un pays) cite **au moins une source** avec une URL https.
- ✅ Chaque source indique comment elle a été contrôlée : `"verification": "page"` si la page a été lue, `"extrait"` si seul un extrait de moteur de recherche l'a été. L'app affiche « non relue » pour ces dernières.
- Préférer les sources institutionnelles du pays concerné (journal officiel, ministère, musée national, encyclopédie nationale). Pour le contexte, compléter par des sources académiques ou encyclopédiques reconnues. Wikipédia n'est qu'une source secondaire.
- Une source partisane est acceptée pour **montrer** un point de vue, à condition de le signaler dans son titre, par exemple « (article partisan) ».

## 2. Écriture des regards

- Décrire un récit **attesté** (nom officiel, manuel scolaire, commémoration, institution), pas une opinion supposée de « la population ».
- Dater et attribuer : « depuis un décret de 2002 », « selon l'historien X ».
- Quand les sources divergent (dates, chiffres), le dire plutôt que choisir silencieusement.
- Le regard français est un regard parmi d'autres : il doit lui aussi être situé et sourcé.

## 3. Formats

| Format | Ce qui est demandé au joueur | Contenu obligatoire |
|---|---|---|
| `qcm` (QCM + éclairage) | Choisir la bonne réponse | ✅ explication et au moins un regard « Et ailleurs ? » |
| `vrai-faux-selon` | Vrai, faux ou « plus nuancé » | ✅ ce qu'on entend en France, verdict, explication, au moins un regard |
| `devine-pays` | Deviner le pays d'origine d'un nom ou d'un extrait | ✅ extrait, choix, explication, au moins une source |
| `qui-dit-quoi` | Associer chaque pays à la réponse qu'il retient | ✅ au moins 2 regards aux réponses distinctes, et un **statut des preuves** sourcé |

### Statut des preuves (`qui-dit-quoi`)

Ces statuts s'excluent mutuellement : choisir le premier qui s'applique.

1. `etabli` : les preuves convergent vers une réponse.
2. `definition` : chaque prétendant a des preuves ; la réponse dépend du critère retenu (premier vol « contrôlé » ou « public »…).
3. `debattu` : les spécialistes s'opposent sur l'interprétation des mêmes preuves.
4. `indetermine` : les preuves manquent pour trancher.

## 4. Taxonomie

Les catégories (`data/taxonomie.json`) servent à naviguer. Certaines sous-catégories reprennent une périodisation française ou européenne (« Ancien Régime », « Moyen Âge ») : c'est un biais assumé pour la navigation, que les regards doivent compenser. Règle d'affectation entre catégories : un édifice va en « Peinture, sculpture et architecture » si la question porte sur son style, en « Monuments et sites » si elle porte sur sa localisation.
