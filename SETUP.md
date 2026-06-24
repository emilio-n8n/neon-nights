# Procédure complète

Tout est déjà prêt sur le disque. Voici les commandes à exécuter une par une.

---

## 1. Créer le dépôt GitHub

```bash
# Avec token GitHub (classic, scope repo)
curl -s -H "Authorization: token MON_TOKEN_GITHUB" \
  -d '{"name":"neon-nights"}' \
  https://api.github.com/user/repos
```

Ou avec gh CLI :
```bash
gh repo create neon-nights --public --description "NEON NIGHTS - 3D open world browser game"
```

---

## 2. Initialiser git et pusher

```bash
cd /teamspace/studios/this_studio/game
git init
git add -A
git commit -m "Initial commit - NEON NIGHTS open world game"
git branch -M main
git remote add origin https://github.com/TON_USERNAME/neon-nights.git
git push -u origin main
```

---

## 3. Lancer le jeu en local

```bash
cd /teamspace/studios/this_studio/game
npm install
npm run dev
```

Ouvrir **http://localhost:5173** dans le navigateur.

---

## 4. Commandes utiles

| Commande | Action |
|----------|--------|
| `npm run dev` | Lance le serveur de dev |
| `npm run build` | Compile et build la version production |
| `npx tsc --noEmit` | Vérifie les erreurs TypeScript sans build |

---

## Structure du projet

```
game/
├── src/
│   ├── main.ts              # Point d'entrée
│   ├── Game.ts              # Orchestrateur principal
│   ├── core/                # EventBus, InputManager, Time, GameState
│   ├── rendering/           # Three.js, caméra, post-processing, particles, sky
│   ├── world/               # CityGenerator, Buildings, Props, Park, Waterfront
│   ├── entities/            # Player, Vehicle, NPC, Bullet
│   ├── physics/             # PhysicsWorld (cannon-es)
│   ├── controllers/         # PlayerController, VehicleController
│   ├── ai/                  # PedestrianAI, TrafficAI, PoliceAI, Pathfinding
│   ├── systems/             # Wanted, Weapon, Combat, Mission, Audio
│   ├── weapons/             # WeaponDefs
│   ├── missions/            # TimeTrial, Delivery, Escape
│   └── ui/                  # HUD, MiniMap, ControlHints, Title, GameOver
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── .gitignore
├── README.md
└── SETUP.md
```

---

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
