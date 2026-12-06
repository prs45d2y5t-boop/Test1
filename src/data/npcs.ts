export type NpcId = 'hanne' | 'arne' | 'piet' | 'silke';

export interface NpcDef {
  id: NpcId;
  name: string;
  role: string;
  place: string;
  spot: string;
  lines: readonly string[];
}

/** Said in the harbor after the player has fished the trench at night. */
export const ARNE_AFTER = 'Das versunkene Licht. Ein zweites Leuchtfeuer fiel in die Rinne. Es erlosch nie.';
export const SILKE_AFTER = 'Das versunkene Licht hat dich gesehen. Die Nachtfische folgen ihm, nicht dir.';

export const NPCS: readonly NpcDef[] = [
  {
    id: 'hanne',
    name: 'Hanne Reep',
    role: 'Händlerin',
    place: 'Laden am Kai',
    spot: 'Kai',
    lines: [
      'Frisch vom Haken? Dann rüber damit. Ich zahle fair – nachts sogar besser.',
      'Die Rute da hinten reicht tiefer. Kostet, ja. Dafür reißt sie dir nicht so schnell.',
      'Wenn der Nebel kommt, kommst du zurück. Dein Fang wartet nicht – ich auch nicht ewig.',
    ],
  },
  {
    id: 'arne',
    name: 'Arne Lucht',
    role: 'Leuchtturmwärter',
    place: 'Leuchtturm',
    spot: 'Turm',
    lines: [
      'Das Licht bleibt an. Solange es brennt, findest du den Weg nach Hause.',
      'Die Rinne ist nachts kein Wasser mehr. Sie ist ein Mund.',
      'Nimm die Laterne. Ohne sie zählst du da draußen nicht.',
    ],
  },
  {
    id: 'piet',
    name: 'Piet Kimm',
    role: 'Alter Fischer',
    place: 'Steg',
    spot: 'Steg',
    lines: [
      "Makrele bei Sonne, Dorsch wenn's zieht. So einfach war's mal.",
      'Pack den Laderaum klug. Eine schiefe Punktflunder blockiert dir die halbe Kiste.',
      'Nachtfische zahlen gut. Ob sie das wert sind, fragst du besser den Turm.',
    ],
  },
  {
    id: 'silke',
    name: 'Silke Grauwasser',
    role: 'Geheimnisvolle Frau',
    place: 'Äußerster Steg',
    spot: 'Außensteg',
    lines: [
      'Unten liegt etwas, das sich erinnert. Fang nicht alles, was leuchtet.',
      'Drei Boote sind raus. Zwei kamen wieder. Das dritte kennt nur die Rinne.',
      'Wenn die Augen dich ansehen … wirf die Leine ab.',
    ],
  },
];

export function npcById(id: NpcId): NpcDef {
  const found = NPCS.find((npc) => npc.id === id);
  if (!found) throw new Error(`Unbekannte Figur: ${id}`);
  return found;
}

export function dialogLines(id: NpcId, witnessed: boolean): readonly string[] {
  const npc = npcById(id);
  if (!witnessed) return npc.lines;
  if (id === 'arne') return [...npc.lines, ARNE_AFTER];
  if (id === 'silke') return [...npc.lines, SILKE_AFTER];
  return npc.lines;
}

export function allDialogLines(): string[] {
  const lines: string[] = [];
  for (const npc of NPCS) lines.push(...dialogLines(npc.id, true));
  return lines;
}

export function openingLine(
  id: NpcId,
  night: boolean,
  witnessed: boolean,
  opts: { cargo: boolean; lantern: boolean },
): number {
  const last = dialogLines(id, witnessed).length - 1;
  if (id === 'hanne') {
    if (night) return 2;
    if (opts.cargo) return 0;
    return 1;
  }
  if (id === 'arne') {
    if (witnessed && !night) return last;
    if (!opts.lantern) return 2;
    return night ? 1 : 0;
  }
  if (id === 'piet') return night ? 2 : 0;
  if (witnessed) return last;
  return night ? 0 : 1;
}

export function lightReaction(bySilke: boolean): { speaker: string; line: string } {
  if (bySilke) return { speaker: 'Silke Grauwasser', line: SILKE_AFTER };
  return { speaker: 'Arne Lucht', line: ARNE_AFTER };
}

export function presence(id: NpcId, night: boolean): string {
  if (id === 'silke') {
    return night
      ? 'Sie steht am äußersten Steg, wo der Nebel anfängt.'
      : 'Bei Tag fast nur ein Umriss. Im Nebel spricht sie deutlicher.';
  }
  if (id === 'arne') {
    return night ? 'Nacht. Sein Strahl schneidet durch den Nebel.' : 'Tag. Das Fahrwasser ist klar, der Turm hält Wache.';
  }
  if (id === 'piet') return 'Er flickt Netze am Steg und redet mit jedem, der anlegt.';
  return night ? 'Der Laden ist noch offen. Der Fang wartet nicht ewig.' : 'Sie kauft, was du an Land ziehst, und verkauft, was tiefer reicht.';
}

export function spotLabel(id: NpcId, night: boolean): string {
  if (id === 'silke' && night) return 'Nebel';
  return npcById(id).spot;
}
