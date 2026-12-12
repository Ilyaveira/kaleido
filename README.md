# Kaléido

**La culture générale vue d'ici… et d'ailleurs.**

Un quiz de culture générale qui confronte les récits nationaux. À l'école, en France, on apprend l'histoire, les sciences ou la géographie depuis un point de vue français. Kaléido montre comment d'autres pays racontent les mêmes faits, dans l'esprit de *Courrier international*.

## Quatre formats, mélangés dans chaque partie

- **QCM + éclairage** : une question classique, puis « Et ailleurs ? ».
- **Vrai ou faux… selon qui ?** : une affirmation qui passe pour un fait en France, confrontée aux autres récits.
- **Devine le pays** : de quel pays vient ce nom, cet extrait ?
- **Qui dit quoi ?** : associer chaque pays à sa réponse, puis voir ce que disent **les preuves** (établi, question de définition, débattu, indéterminé).

Chaque regard est sourcé : voir la [charte éditoriale](docs/charte-editoriale.md).

## Développement

```bash
npm install
npm run dev        # serveur local
npm run validate   # vérifie la banque de questions
npm run build      # validation + types + build dans dist/
```

- Questions : `data/questions/*.json` (un fichier par catégorie, tous fusionnés au build).
- Taxonomie : `data/taxonomie.json`.
- Modèle de données : `src/types.ts`.
- La progression est stockée dans le navigateur (localStorage) ; rien n'est envoyé à un serveur.

## Déploiement

Chaque push sur `main` valide la banque, puis déploie sur GitHub Pages si le dépôt est public (Settings → Pages → Source : « GitHub Actions »).
