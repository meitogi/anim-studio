# Crédits — globe-circuit-crevettes

| Élément | Source | Auteur | Licence | Utilisé pour |
|---|---|---|---|---|
| Contours des terres « land-50m » | paquet npm `world-atlas` (Natural Earth) | Mike Bostock / Natural Earth | ISC / domaine public | continents du globe |
| three.js | https://threejs.org | mrdoob et contributeurs | MIT | rendu 3D |
| GSAP | https://gsap.com | GreenSock | licence standard GSAP (gratuite) | animation |
| d3-geo, topojson-client | paquets npm `d3`, `topojson-client` | Mike Bostock | ISC | projection de la carte en texture |
| Police Montserrat | @fontsource/montserrat | Julieta Ulanovsky | OFL-1.1 | textes |
| Police Roboto Mono | @fontsource/roboto-mono | Christian Robertson | Apache-2.0 | compteur |

## Méthode de calcul des distances

Distances « à vol d'oiseau » = longueur de l'arc de grand cercle entre deux villes, par la **formule de haversine**, sur une Terre sphérique de rayon **R = 6 371 km** :

a = sin²(Δφ/2) + cos φ1 · cos φ2 · sin²(Δλ/2)
d = 2 · R · asin(√a)

(φ = latitude, λ = longitude, en radians). Le calcul est fait dans `index.html` à partir des coordonnées ci-dessous, réglables dans l'onglet Réglages ; le compteur affiche la somme des deux étapes, qui progresse avec l'arc.

Coordonnées utilisées (valeurs usuelles arrondies, à recouper avec GeoNames ou Wikipédia — aucune source n'a été fournie) :

| Ville | Latitude | Longitude |
|---|---|---|
| Hô Chi Minh-Ville | 10,8231 N | 106,6297 E |
| Rotterdam | 51,9244 N | 4,4777 E |
| Paris | 48,8566 N | 2,3522 E |

Résultats avec ces valeurs : Hô Chi Minh-Ville → Rotterdam ≈ 9 878 km ; Rotterdam → Paris ≈ 373 km ; total ≈ 10 251 km.
Ce sont des distances en ligne droite sur la sphère, pas la longueur d'un trajet réel (route, mer, air). La Terre n'est pas une sphère parfaite : écart possible de quelques dizaines de km (≈ 0,5 %).

## Sources des chiffres
- Aucun chiffre de santé. Le texte des étapes (élevage de crevettes → décorticage → vente) est une hypothèse de scénario, modifiable dans Réglages.
