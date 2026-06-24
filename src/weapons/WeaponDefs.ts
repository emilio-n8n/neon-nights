export interface WeaponDef {
  name: string;
  type: 'pistol' | 'shotgun';
  damage: number;
  range: number;
  fireRate: number; // seconds between shots
  ammoPerShot: number;
  spread: number; // radians
  recoil: number; // upward kick
  bulletSpeed: number;
  magazineSize: number;
  reloadTime: number;
}

export const WEAPONS: Record<string, WeaponDef> = {
  pistol: {
    name: 'Pistol',
    type: 'pistol',
    damage: 20,
    range: 50,
    fireRate: 0.3,
    ammoPerShot: 1,
    spread: 0.02,
    recoil: 0.05,
    bulletSpeed: 60,
    magazineSize: 15,
    reloadTime: 1.5,
  },
  shotgun: {
    name: 'Shotgun',
    type: 'shotgun',
    damage: 15,
    range: 30,
    fireRate: 0.8,
    ammoPerShot: 6, // pellets
    spread: 0.12,
    recoil: 0.15,
    bulletSpeed: 40,
    magazineSize: 6,
    reloadTime: 2.5,
  },
};
