import type { UpgradeId } from '../core/types';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  blurb: string;
  max: number;
  prices: number[];
  levels: string[];
}

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'engine',
    name: 'Motor',
    blurb: 'Mehr Fahrt. Stufe 1 öffnet das Riff.',
    max: 2,
    prices: [40, 190],
    levels: ['Zieht stärker und öffnet den Weg zum Riff.', 'Deutlich schneller über die offene See.'],
  },
  {
    id: 'line',
    name: 'Leine',
    blurb: 'Mehr Tiefe. Stufe 2 öffnet die Rinne.',
    max: 2,
    prices: [55, 220],
    levels: ['Erreicht die mittlere Tiefe.', 'Erreicht den Grund und öffnet die Rinne.'],
  },
  {
    id: 'rod',
    name: 'Rute',
    blurb: 'Ruhigerer Drill, bessere Chance auf Seltenes.',
    max: 3,
    prices: [80, 170, 300],
    levels: [
      'Der Anhau-Moment wird etwas länger.',
      'Der Fangbalken wird breiter.',
      'Seltene Fische beißen öfter an.',
    ],
  },
  {
    id: 'hold',
    name: 'Laderaum',
    blurb: 'Ein größeres Gitter für den Fang.',
    max: 2,
    prices: [100, 210],
    levels: ['Das Gitter wächst auf 8×4.', 'Noch ein Deck: 8×5.'],
  },
  {
    id: 'lantern',
    name: 'Laterne',
    blurb: 'Dämpft die Unruhe der Nacht und lockt Aberrationen.',
    max: 1,
    prices: [120],
    levels: ['Ein warmes Licht am Mast. Die Nacht wird leiser.'],
  },
  {
    id: 'mask',
    name: 'Taucherbrille',
    blurb: 'Kurze Tauchgänge am Riff und in der Rinne.',
    max: 1,
    prices: [160],
    levels: ['Du kannst hinabsteigen und Fische mit dem Netz holen.'],
  },
];

export function upgradeDef(id: UpgradeId): UpgradeDef {
  const found = UPGRADES.find((entry) => entry.id === id);
  if (!found) throw new Error(`Unbekannte Verbesserung: ${id}`);
  return found;
}
