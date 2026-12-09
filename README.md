# Pointure

**Vérifiez une paire de baskets avant de l'acheter.** Pointure analyse les photos d'une paire Nike ou Adidas. Il lit les étiquettes, recalcule les codes, compare la boîte et la paire, puis examine les coutures, les logos et les finitions. Le résultat est un rapport clair des points cohérents et des points douteux.

Pointure ne certifie jamais qu'une paire est authentique : c'est une aide à la décision pour les achats d'occasion (Vinted, Leboncoin, eBay…).

En ligne : https://pointure.joelbroutin.fr

![Accueil](docs/accueil.jpg)

## Deux niveaux de contrôle

### 1. Contrôles automatiques (code, règles fixes)

Les informations lues sur les étiquettes sont vérifiées par des règles déterministes et testées ([`shared/checks.ts`](shared/checks.ts)) :

| Contrôle | Principe |
|---|---|
| Format de la référence | Nike : `XXXXXX-000` (ex. DD1391-100). Adidas : 1 ou 2 lettres et 4 à 5 chiffres (ex. GZ5922). |
| Code-barres | La clé de contrôle (dernier chiffre) d'un UPC-A, EAN-13, EAN-8 ou GTIN-14 est recalculée. Un code inventé est presque toujours faux. |
| Dates de production (Nike) | Format MM/JJ/AA, la fin après le début, pas de date future, une fenêtre de durée plausible. |
| Boîte et étiquette | Même référence, même code-barres, mêmes tailles (US, UK, EU, cm). |
| Les deux chaussures | Même référence et même taille sur les deux étiquettes. |

### 2. Examen visuel (Claude, modèle de vision)

Les photos sont envoyées à Claude (Anthropic) avec un **schéma de réponse imposé** : le modèle remplit un outil `rapport_authentification`, sans texte libre. Il doit :
- recopier les étiquettes champ par champ, et mettre `null` plutôt que deviner un chiffre ;
- répondre à une liste fixe de points de contrôle par marque : logo, talon, impression de l'étiquette, coutures, colle, semelles, boîte, cohérence de la paire. Chaque point reçoit le statut `ok`, `doute`, `anomalie` ou `absent` ;
- signaler les photos inexploitables ;
- dire si la référence correspond au modèle photographié, seulement s'il en est certain.

Le serveur considère cette réponse comme une donnée non fiable. Il la nettoie (valeurs inattendues écartées, longueurs limitées), puis la combine aux contrôles automatiques pour produire la synthèse ([`shared/report.ts`](shared/report.ts)) : **aucune incohérence relevée**, **des points à vérifier**, **incohérences sérieuses** ou **photos insuffisantes**.

![Rapport](docs/rapport.jpg)

## Vie privée et coûts

- Les photos sont réduites dans le navigateur (1 568 px au maximum), envoyées pour l'analyse, puis jamais stockées.
- Seul le rapport écrit est conservé 90 jours, pour pouvoir le partager. Il ne contient pas les photos.
- Des quotas protègent le budget d'API : 6 analyses par connexion et par jour (l'adresse IP n'est conservée que sous forme d'empreinte, renouvelée chaque jour), et 200 analyses par jour au total. Ces limites se règlent dans `wrangler.jsonc`.
- Une analyse avec Claude Sonnet 5.5 coûte environ 5 à 6 centimes, pour 6 photos.

## Stack

- **Cloudflare Workers** pour l'API et le service des fichiers, **D1** pour les rapports et les quotas.
- **TypeScript**, Vite, sans framework côté interface (22 Ko de JavaScript compressés à 8 Ko).
- **API Anthropic Messages** : vision, avec `tool_choice` imposé pour obtenir une réponse structurée.
- Police Archivo, avec un axe de largeur : étroite pour les titres, normale pour le texte.

```
shared/   catalogue des photos et des points de contrôle, contrôles automatiques, synthèse
worker/   API : validation, quotas, appel à Claude, nettoyage de la réponse, rapports
src/      interface : parcours photo guidé et page de rapport (imprimable)
tests/    18 tests (codes-barres, références, tailles, dates, synthèse, requête au modèle)
```

## Lancer en local

```bash
npm install
npm run db:local
cp .dev.vars.example .dev.vars
npm run preview      # http://localhost:8787
npm test
```

En local, copiez `.dev.vars.example` en `.dev.vars` : il active `MOCK=1` : sans clé d'API, l'analyse renvoie une réponse simulée, ce qui permet de tester toute l'interface.

## Déployer

```bash
npx wrangler login
npx wrangler d1 create pointure          # copier le database_id dans wrangler.jsonc
npm run db:remote
npx wrangler secret put ANTHROPIC_API_KEY  # clé créée sur console.anthropic.com
npm run deploy
```

Le domaine `pointure.joelbroutin.fr` est déclaré dans `wrangler.jsonc` et créé automatiquement au déploiement.

## Limites

- Les copies les plus soignées (« superfakes ») peuvent passer une analyse photo. Pour un achat important, une authentification physique reste indispensable.
- Le modèle peut mal lire un chiffre : le rapport affiche toujours ce qui a été lu, pour que l'utilisateur puisse vérifier.
- Pointure n'est affilié ni à Nike ni à Adidas. Les noms de marques ne servent qu'à désigner les produits analysés.

## Auteur

Conçu et développé par [Joel Broutin](https://joelbroutin.fr), développeur web à Wimereux.
