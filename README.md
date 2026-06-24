# NEON NIGHTS 🌃

Un jeu d'action en monde ouvert 3D dans le navigateur, inspiré de Grand Theft Auto.

## Lancement

```bash
npm install
npm run dev
```

Ouvrir **http://localhost:5173** dans le navigateur.

## Touches (clavier AZERTY)

| Touche | Action |
|--------|--------|
| Z / S | Avancer / Reculer |
| Q / D | Gauche / Droite |
| Souris | Regarder / Viser |
| Shift | Courir / Handbrake |
| E | Interagir (voler/sortir voiture) |
| Clic gauche | Tirer |
| Clic droit | Viser |
| R | Recharger |
| 1 / 2 | Changer d'arme |
| H | Klaxon |

## Gameplay

- **Ville ouverte** : rues, immeubles, parc, front de mer
- **Vol de voitures** : approchez-vous et appuyez sur E
- **Police** : 5 niveaux de recherche, poursuites intelligentes
- **Armes** : pistolet et fusil à pompe (ramassez les marqueurs au sol)
- **Missions** : marqueurs jaunes dans la ville
- **Cycle jour/nuit** avec éclairage dynamique
- **Audio procédural** : moteurs, crissements, sirènes, tirs

## Stack

- **Moteur 3D** : Three.js
- **Physique** : cannon-es (RaycastVehicle)
- **Build** : Vite + TypeScript
- **Audio** : Web Audio API (synthèse procédurale)
