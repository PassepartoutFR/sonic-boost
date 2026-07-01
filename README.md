# Sonic Boost — Volume Booster & EQ

Extension Chrome/Brave qui **booste le volume au-delà des 100% système** avec un égaliseur 3 bandes (graves, médiums, aigus) et un limiteur anti-distorsion.

![Version](https://img.shields.io/badge/version-1.0.0-orange)
![Manifest](https://img.shields.io/badge/manifest-v3-blue)

## Fonctionnalités

- **Volume Boost** : 100% → 600% (6× le volume original)
- **Égaliseur** : Graves / Médiums / Aigus (−12 à +12 dB)
- **Limiteur** : Compresseur dynamique intégré pour éviter la saturation
- **Mode Auto** : Détecte les `<audio>` et `<video>` (YouTube, Spotify, etc.)
- **Mode Capture** : Capture l'audio complet de l'onglet actif

## Installation (mode développeur)

### Chrome / Brave / Edge

1. Ouvre `brave://extensions` (ou `chrome://extensions`)
2. Active le **Mode développeur** (coin supérieur droit)
3. Clique **Charger l'extension non empaquetée**
4. Sélectionne le dossier du projet :

```
C:\Users\a007s\sonic-boost
```

5. Va sur une page avec de l'audio (YouTube, etc.), clique sur l'icône Sonic Boost et monte le volume !

## Utilisation

| Réglage | Description |
|---------|-------------|
| **Volume Boost** | Multiplie le volume (200% = 2× plus fort) |
| **Graves** | Boost/cut les basses fréquences (~120 Hz) |
| **Médiums** | Boost/cut les fréquences vocales (~1 kHz) |
| **Aigus** | Boost/cut les hautes fréquences (~4 kHz) |
| **Mode Auto** | Recommandé pour la plupart des sites |
| **Mode Capture** | Pour les sites sans lecteur HTML5 standard |

> **Conseil** : Commence à 200% et monte progressivement. Au-delà de 400%, le limiteur compresse davantage — tu gagneras en volume perçu sans explosion des haut-parleurs.

## Architecture

```
Page (audio/video) → Web Audio API → Gain → EQ 3 bandes → Limiter → Sortie
```

- `content/content.js` — Intercepte les éléments média en mode Auto
- `offscreen/offscreen.js` — Traite l'audio capturé en mode Capture
- `popup/` — Interface utilisateur
- `background/service-worker.js` — Orchestration et persistance

## Développement

```bash
node scripts/generate-icons.js
```

## Licence

MIT — Fais-en ce que tu veux.