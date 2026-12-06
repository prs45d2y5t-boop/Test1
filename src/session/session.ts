import { objective } from '../core/state';
import type { Band, GameEvent, GameState, ModalId, PlacedFish, Species, UpgradeId, ZoneId } from '../core/types';
import { clamp, mulberry32, uid } from '../core/rng';
import { getSpecies } from '../data/species';
import { upgradeDef } from '../data/upgrades';
import { BAND_DEPTH, BAND_LABEL, DOCK_X, FISH_MIN_X, SUNKEN_LIGHT, WATERLINE, bandAllowed, depthToY, zoneAt, zoneName } from '../data/zones';
import { cargoValue, fishValue, sellAll, tryBuy } from '../economy/economy';
import { Fishing } from '../fishing/fishing';
import { tuningFor } from '../fishing/reel';
import { rollSpecies } from '../fishing/roll';
import { canPlace, findSpot, holdDims, shapeOf } from '../inventory/hold';
import { saveGame } from '../save/save';
import { isNight } from '../time/clock';
import { createDiver, netScore, stepDiver, type Diver } from '../diving/diving';
import { consumeAction, keys } from '../input/input';
import { TARGET, createAmbient, spawnAmbient, swimAmbient, zoneCount, type AmbientFish } from '../world/ambient';
import { nextBoatX, stepVelocity } from '../world/boat';

export class Session {
  state: GameState;
  fishing = new Fishing();
  diver: Diver | null = null;
  ambient: AmbientFish[] = [];
  modal: ModalId | null = null;
  hand: PlacedFish | null = null;
  events: GameEvent[] = [];
  boatVx = 0;
  selectedBand: Band = 'shallow';
  hintDismissed = -1;
  revision = 1;
  time = 0;
  private nextAmbientId: number;
  private saveAcc = 0;
  private gateCd = 0;
  private panicTick = 0;
  private heartTick = 0;
  private castCooldown = 0;
  private spawnAcc = 0;
  private wasNight: boolean;
  private zone: ZoneId;
  private rng = mulberry32(Date.now() % 100000);

  constructor(state: GameState) {
    this.state = state;
    const seeded = createAmbient(mulberry32(11));
    this.ambient = seeded.fish;
    this.nextAmbientId = seeded.nextId;
    this.zone = zoneAt(state.boatX);
    this.wasNight = isNight(state.minutes);
  }

  bump(): void {
    this.revision += 1;
  }

  drain(): GameEvent[] {
    const pending = this.events;
    this.events = [];
    return pending;
  }

  toast(text: string): void {
    this.events.push({ type: 'toast', text });
  }

  banner(text: string): void {
    this.events.push({ type: 'banner', text });
  }

  update(dt: number): void {
    const step = Math.min(dt, 0.05);
    this.time += step;
    if (this.modal) {
      consumeAction();
      keys.holding = false;
      this.tickWorld(step, true);
      return;
    }
    const action = consumeAction();
    this.castCooldown = Math.max(0, this.castCooldown - step);
    if (this.diver) this.updateDive(step, action);
    else {
      this.updateBoat(step);
      this.updateFishing(step, action);
    }
    this.tickWorld(step, false);
  }

  private tickWorld(dt: number, paused: boolean): void {
    const attract = isNight(this.state.minutes) ? SUNKEN_LIGHT : null;
    for (const fish of this.ambient) swimAmbient(fish, dt, this.time, attract);
    this.maintainAmbient(dt);
    if (!paused) this.updateClockAndPanic(dt);
    this.saveAcc += dt;
    if (this.saveAcc > 5) {
      this.saveAcc = 0;
      this.persist();
    }
  }

  private updateBoat(dt: number): void {
    const locked = this.fishing.phase !== 'idle';
    const dir = (keys.left ? -1 : 0) + (keys.right ? 1 : 0);
    this.boatVx = stepVelocity(this.boatVx, dir, this.state.upgrades.engine, locked, dt);
    const proposed = this.state.boatX + this.boatVx * dt;
    const gated = nextBoatX(this.state.boatX, proposed, this.state.upgrades.engine, this.state.upgrades.line);
    this.gateCd = Math.max(0, this.gateCd - dt);
    if (gated.hit && this.gateCd <= 0) {
      this.gateCd = 4.5;
      this.toast(
        gated.hit === 'reef'
          ? 'Die Strömung vor dem Riff ist zu stark. Ein besserer Motor würde helfen.'
          : 'Die Rinne bleibt zu. Du brauchst Motor und Leine der Stufe 2.',
      );
    }
    this.state.boatX = gated.x;
    const zone = zoneAt(this.state.boatX);
    if (zone !== this.zone) {
      const previous = this.zone;
      this.zone = zone;
      this.onZone(previous, zone);
    }
    if (this.state.tutorialStep === 0 && this.state.boatX > 1800) {
      this.state.tutorialStep = 1;
      this.bump();
    }
  }

  private onZone(previous: ZoneId, zone: ZoneId): void {
    if (zone === 'harbor' && previous !== 'harbor' && isNight(this.state.minutes) && !this.state.flags.nightDocked) {
      this.state.flags.nightDocked = true;
      this.state.stats.nights += 1;
      this.banner('Du hast die Nacht überstanden. Leuchtholm hält.');
      this.events.push({ type: 'sfx', name: 'harbor' });
      this.persist();
    }
    if (zone === 'reef' && !this.state.flags.seenReef) {
      this.state.flags.seenReef = true;
      this.banner('Das Riff. Unter dem Kiel wird es bunt.');
    }
    if (zone === 'trench' && !this.state.flags.seenTrench) {
      this.state.flags.seenTrench = true;
      this.banner('Die Rinne. Hier unten ist das Licht nur zu Gast.');
    }
    this.bump();
  }

  private updateFishing(dt: number, action: boolean): void {
    const phase = this.fishing.phase;
    if (phase === 'idle' && action && this.castCooldown <= 0) {
      if (this.hand) this.toast('Lege den Fisch in den Laderaum oder lass ihn frei.');
      else if (this.state.boatX < DOCK_X) this.openHarbor();
      else this.tryCast();
    }
    const holding = keys.holding || keys.spaceDown;
    const event = this.fishing.update(dt, action, holding);
    if (event.bite) {
      this.banner('Anhauen!');
      this.events.push({ type: 'sfx', name: 'bite' });
      this.events.push({ type: 'shake', ms: 90 });
      if (this.state.tutorialStep < 3) this.state.tutorialStep = 3;
      this.bump();
    }
    if (event.reel && this.state.tutorialStep < 4) {
      this.state.tutorialStep = 4;
      this.bump();
    }
    if (event.empty) {
      this.toast('Nichts beißt in dieser Tiefe.');
      this.castCooldown = 0.35;
    }
    if (event.escaped) {
      this.state.stats.escaped += 1;
      this.toast(event.reason === 'late' ? 'Zu spät. Der Fisch ist weg.' : 'Die Leine reißt.');
      this.events.push({ type: 'sfx', name: 'escape' });
      this.castCooldown = 0.4;
      this.persist();
    }
    if (event.caught) this.onCaught(event.caught);
  }

  private tryCast(): void {
    const zone = zoneAt(this.state.boatX);
    if (zone === 'harbor' || this.state.boatX < FISH_MIN_X) {
      this.toast('So nah am Steg beißt nichts. Segle ein Stück auf die Bucht hinaus.');
      return;
    }
    if (!bandAllowed(this.selectedBand, this.state.upgrades.line)) {
      this.toast('Die Leine reicht nicht so tief.');
      return;
    }
    const night = isNight(this.state.minutes);
    let species = rollSpecies(this.state, zone, this.selectedBand, night);
    let easy = false;
    if (!this.state.flags.firstCatch && zone === 'bay' && this.selectedBand === 'shallow') {
      species = getSpecies('hering');
      easy = true;
    }
    const rarity = species?.rarity ?? 'common';
    const window = (easy ? 1.15 : biteBase(rarity)) + this.state.upgrades.rod * 0.07;
    this.fishing.cast(species, BAND_DEPTH[this.selectedBand], window, tuningFor(rarity, this.state.upgrades.rod, easy), easy);
    this.markSunkenLight(this.state.boatX);
    this.events.push({ type: 'sfx', name: 'cast' });
    if (this.state.tutorialStep < 2) this.state.tutorialStep = 2;
    this.bump();
  }

  private onCaught(species: Species, fromNet = false): void {
    const night = isNight(this.state.minutes);
    const value = fishValue(species, night);
    const entry = this.state.journal[species.id] ?? { caught: 0, best: 0 };
    entry.caught += 1;
    entry.best = Math.max(entry.best, value);
    this.state.journal[species.id] = entry;
    this.state.stats.caught += 1;
    this.state.flags.firstCatch = true;
    const fish: PlacedFish = {
      uid: uid(),
      speciesId: species.id,
      x: 0,
      y: 0,
      rot: 0,
      caughtAtNight: night,
    };
    const spot = findSpot(this.state, species.id);
    if (spot) {
      fish.x = spot.x;
      fish.y = spot.y;
      fish.rot = spot.rot;
      this.state.inventory.push(fish);
      if (this.state.tutorialStep < 5) this.state.tutorialStep = 5;
    } else {
      this.hand = fish;
      this.modal = 'inventory';
      this.toast('Der Laderaum ist voll. Ordne um oder lass den Fisch frei.');
    }
    this.banner(`${species.name} gefangen`);
    this.events.push({ type: 'sfx', name: 'catch' });
    this.events.push({ type: 'shake', ms: 160 });
    this.events.push({ type: 'splash', x: this.diver?.x ?? this.state.boatX + 20, y: this.diver?.y ?? depthToY(this.fishing.castDepth || 0.2) });
    if (!fromNet) this.removeNearest(species.id, this.state.boatX);
    this.castCooldown = 0.2;
    this.bump();
    this.persist();
  }

  private removeNearest(speciesId: string, x: number): void {
    let best = -1;
    let bestDist = 220;
    this.ambient.forEach((fish, index) => {
      if (fish.speciesId !== speciesId) return;
      const dist = Math.abs(fish.x - x);
      if (dist < bestDist) {
        best = index;
        bestDist = dist;
      }
    });
    if (best >= 0) this.ambient.splice(best, 1);
  }

  private updateClockAndPanic(dt: number): void {
    const atDock = this.state.boatX < DOCK_X && !this.diver && this.fishing.phase === 'idle' && Math.abs(this.boatVx) < 24;
    let scale = atDock ? 0 : 6;
    if (this.fishing.phase !== 'idle') scale *= 0.45;
    if (this.diver) scale *= 0.55;
    if (scale > 0) {
      this.state.minutes += dt * scale;
      while (this.state.minutes >= 1440) {
        this.state.minutes -= 1440;
        this.state.day += 1;
      }
    }
    const night = isNight(this.state.minutes);
    if (night && !this.wasNight) {
      this.banner('Die Nacht kommt über die See.');
      this.events.push({ type: 'sfx', name: 'night' });
      this.bump();
    }
    if (!night && this.wasNight) {
      this.state.flags.nightDocked = false;
      this.toast('Der Morgen graut.');
      this.bump();
    }
    this.wasNight = night;
    const atSea = zoneAt(this.state.boatX) !== 'harbor';
    if ((atSea || this.diver) && night) {
      const zone = zoneAt(this.state.boatX);
      let rate = zone === 'trench' ? 6.5 : zone === 'reef' ? 4.6 : 3.2;
      if (this.state.upgrades.lantern > 0) rate *= 0.38;
      if (this.diver) rate *= 1.25;
      this.state.panic = Math.min(100, this.state.panic + rate * dt);
      this.panicTick -= dt;
      if (this.state.panic > 72 && this.panicTick <= 0) {
        this.panicTick = 8;
        this.events.push({ type: 'shake', ms: 200 });
        this.events.push({ type: 'sfx', name: 'bump' });
        this.toast('Etwas streift den Kiel.');
        if (this.state.panic > 90 && this.state.inventory.length > 0 && this.rng() < 0.4) {
          const lost = this.state.inventory.pop();
          if (lost) this.toast(`${getSpecies(lost.speciesId).name} rutscht über Bord.`);
          this.bump();
        }
      }
      if (this.state.panic >= 100) {
        this.state.panic = 42;
        this.panicTick = 6;
        if (this.diver) this.endDive('panic');
        this.state.boatX = Math.max(400, this.state.boatX - 1100);
        this.boatVx = -140;
        this.zone = zoneAt(this.state.boatX);
        this.banner('Eine dunkle Welle drängt dich zurück Richtung Hafen.');
        this.events.push({ type: 'shake', ms: 420 });
        this.events.push({ type: 'sfx', name: 'bump' });
        this.bump();
      }
      if (this.state.panic > 55) {
        this.heartTick -= dt;
        if (this.heartTick <= 0) {
          this.heartTick = 1.2;
          this.events.push({ type: 'sfx', name: 'heart' });
        }
      }
    } else {
      this.state.panic = Math.max(0, this.state.panic - 12 * dt);
    }
  }

  private maintainAmbient(dt: number): void {
    const night = isNight(this.state.minutes);
    if (!night) this.ambient = this.ambient.filter((fish) => !fish.aberrant);
    this.spawnAcc += dt;
    if (this.spawnAcc < 1.2) return;
    this.spawnAcc = 0;
    (['bay', 'reef', 'trench'] as const).forEach((zone) => {
      if (zoneCount(this.ambient, zone, false) < TARGET[zone]) {
        this.ambient.push(spawnAmbient(zone, this.nextAmbientId, this.rng, false));
        this.nextAmbientId += 1;
      }
    });
    if (night && zoneCount(this.ambient, 'trench', true) < 2) {
      this.ambient.push(spawnAmbient('trench', this.nextAmbientId, this.rng, true));
      this.nextAmbientId += 1;
    }
  }

  private updateDive(dt: number, action: boolean): void {
    if (!this.diver) return;
    const dirX = (keys.left ? -1 : 0) + (keys.right ? 1 : 0);
    const dirY = (keys.up ? -1 : 0) + (keys.down ? 1 : 0);
    stepDiver(this.diver, dirX, dirY, dt, isNight(this.state.minutes), zoneAt(this.diver.x) === 'trench');
    if (action) this.netFish();
    if (keys.up && this.diver.y <= WATERLINE + 36) this.endDive('surface');
    if (this.diver && this.diver.oxygen <= 0) this.endDive('air');
  }

  private markSunkenLight(x: number): void {
    if (this.state.flags.witnessedLight) return;
    if (!isNight(this.state.minutes) || zoneAt(x) !== 'trench') return;
    this.state.flags.witnessedLight = true;
    this.banner('Kaltes Licht in der Tiefe.');
    this.persist();
  }

  private noteLightReturn(): void {
    if (!this.state.flags.witnessedLight || this.state.flags.lightSpeakerSet) return;
    this.state.flags.lightSpeakerSet = true;
    this.state.flags.lightBySilke = isNight(this.state.minutes);
  }

  private netFish(): void {
    if (!this.diver) return;
    const diver = this.diver;
    this.markSunkenLight(diver.x);
    let best: AmbientFish | null = null;
    let bestScore = Infinity;
    for (const fish of this.ambient) {
      const score = netScore(fish.x - diver.x, fish.y - diver.y);
      if (score <= 1 && score < bestScore) {
        best = fish;
        bestScore = score;
      }
    }
    if (!best) {
      this.toast('Kein Fisch in Reichweite.');
      return;
    }
    this.ambient = this.ambient.filter((fish) => fish.id !== best!.id);
    this.onCaught(getSpecies(best.speciesId), true);
  }

  canDive(): boolean {
    const zone = zoneAt(this.state.boatX);
    return (
      this.state.upgrades.mask >= 1 &&
      (zone === 'reef' || zone === 'trench') &&
      this.fishing.phase === 'idle' &&
      !this.hand &&
      !this.diver
    );
  }

  startDive(): void {
    if (!this.canDive()) {
      this.toast('Tauchen geht mit Brille, am Riff oder in der Rinne, und nicht während des Angelns.');
      return;
    }
    this.diver = createDiver(this.state.boatX);
    this.state.stats.dives += 1;
    this.modal = null;
    this.banner('Du gleitest unter die Oberfläche. Achte auf die Luft.');
    this.events.push({ type: 'sfx', name: 'splash' });
    this.bump();
  }

  endDive(reason: 'surface' | 'air' | 'panic'): void {
    if (!this.diver) return;
    this.diver = null;
    if (reason === 'air') {
      this.state.panic = Math.min(100, this.state.panic + 28);
      this.toast('Die Luft ist alle. Du schießt nach oben.');
      this.events.push({ type: 'sfx', name: 'escape' });
    } else if (reason === 'surface') {
      this.toast('Du tauchst am Boot auf.');
    }
    this.events.push({ type: 'shake', ms: 140 });
    this.bump();
    this.persist();
  }

  openHarbor(): void {
    if (this.fishing.phase !== 'idle' || this.diver) return;
    if (this.state.boatX >= DOCK_X) {
      this.toast('Leg am Steg an. Er liegt im Westen.');
      return;
    }
    this.noteLightReturn();
    this.modal = 'harbor';
    if (this.state.tutorialStep === 5) this.state.tutorialStep = 6;
    this.events.push({ type: 'sfx', name: 'harbor' });
    this.bump();
    this.persist();
  }

  openModal(modal: ModalId): void {
    if (this.fishing.phase === 'reeling' || this.fishing.phase === 'bite') return;
    this.modal = modal;
    this.bump();
  }

  closeModal(): void {
    if (this.hand && this.modal === 'inventory') {
      this.toast('Leg den Fisch ab oder lass ihn frei.');
      return;
    }
    this.modal = null;
    this.bump();
  }

  setBand(band: Band): void {
    this.selectedBand = band;
    if (!bandAllowed(band, this.state.upgrades.line)) this.toast(`${BAND_LABEL[band]}: die Leine ist zu kurz.`);
    this.bump();
  }

  setBandFromDepth(depth: number): void {
    const band: Band = depth < 0.34 ? 'shallow' : depth < 0.67 ? 'mid' : 'deep';
    this.selectedBand = band;
    this.bump();
  }

  sellCargo(): void {
    if (!this.state.inventory.length) {
      this.toast('Nichts zu verkaufen.');
      return;
    }
    const count = this.state.inventory.length;
    const total = sellAll(this.state);
    this.banner(`${count} ${count === 1 ? 'Fisch' : 'Fische'} verkauft, ${total} Taler.`);
    this.events.push({ type: 'sfx', name: 'sell' });
    this.bump();
    this.persist();
  }

  buy(id: UpgradeId): void {
    const before = this.state.upgrades[id];
    const result = tryBuy(this.state, id);
    if (!result.ok) {
      this.toast(result.reason ?? 'Das geht nicht.');
      return;
    }
    this.events.push({ type: 'sfx', name: 'buy' });
    this.toast(`${upgradeDef(id).name} verbessert.`);
    if (id === 'engine' && before === 0) this.banner('Das Riff im Osten ist jetzt erreichbar.');
    if (id === 'line' && this.state.upgrades.line === 2) this.banner('Die Leine reicht bis in die Rinne.');
    if (id === 'lantern') this.banner('Die Laterne brennt. Die Nacht wird etwas leiser.');
    if (id === 'mask') this.banner('Die Taucherbrille sitzt. Am Riff kannst du hinabsteigen.');
    if (this.state.tutorialStep === 6) this.state.tutorialStep = 99;
    this.bump();
    this.persist();
  }

  waitForEvening(): void {
    if (this.state.minutes < 18 * 60 + 30) {
      this.state.minutes = 18 * 60 + 30;
      this.toast('Du wartest, bis die Laternen am Steg angehen.');
    }
    this.bump();
    this.persist();
  }

  sleep(): void {
    const nightish = isNight(this.state.minutes) || this.state.minutes >= 18 * 60;
    if (nightish && !this.state.flags.nightDocked) {
      this.state.stats.nights += 1;
      this.state.flags.nightDocked = true;
    }
    this.state.day += 1;
    this.state.minutes = 6 * 60 + 30;
    this.state.panic = 0;
    this.state.flags.nightDocked = false;
    this.wasNight = false;
    this.banner('Der Morgen in Leuchtholm ist still.');
    this.events.push({ type: 'sfx', name: 'harbor' });
    this.bump();
    this.persist();
  }

  pickUp(fishId: string): void {
    if (this.hand) {
      this.toast('Lege erst den Fisch in der Hand ab.');
      return;
    }
    const index = this.state.inventory.findIndex((fish) => fish.uid === fishId);
    if (index < 0) return;
    const [fish] = this.state.inventory.splice(index, 1);
    this.hand = fish;
    this.bump();
  }

  placeHand(x: number, y: number): void {
    if (!this.hand) return;
    const dims = holdDims(this.state.upgrades.hold);
    if (!canPlace(dims.cols, dims.rows, this.state.inventory, this.hand.speciesId, this.hand.rot, x, y)) {
      this.toast('Passt hier nicht.');
      return;
    }
    this.hand.x = x;
    this.hand.y = y;
    this.state.inventory.push(this.hand);
    this.hand = null;
    if (this.state.tutorialStep < 5) this.state.tutorialStep = 5;
    this.bump();
    this.persist();
  }

  moveFish(fishId: string, x: number, y: number): void {
    const fish = this.state.inventory.find((entry) => entry.uid === fishId);
    if (!fish) return;
    const dims = holdDims(this.state.upgrades.hold);
    if (!canPlace(dims.cols, dims.rows, this.state.inventory, fish.speciesId, fish.rot, x, y, fish.uid)) {
      this.toast('Passt hier nicht.');
      return;
    }
    fish.x = x;
    fish.y = y;
    this.bump();
    this.persist();
  }

  rotateHand(): void {
    if (!this.hand) return;
    this.hand.rot = (this.hand.rot + 1) % 4;
    this.bump();
  }

  releaseHand(): void {
    if (!this.hand) return;
    const name = getSpecies(this.hand.speciesId).name;
    this.hand = null;
    this.toast(`${name} schwimmt davon.`);
    this.events.push({ type: 'sfx', name: 'escape' });
    this.bump();
  }

  hint(): string | null {
    if (this.state.tutorialStep >= HINTS.length) return null;
    if (this.hintDismissed === this.state.tutorialStep) return null;
    return HINTS[this.state.tutorialStep];
  }

  dismissHint(): void {
    this.hintDismissed = this.state.tutorialStep;
    this.bump();
  }

  objectiveText(): string {
    return objective(this.state);
  }

  zoneLabel(): string {
    return zoneName(zoneAt(this.diver ? this.diver.x : this.state.boatX));
  }

  cargoWorth(): number {
    return cargoValue(this.state);
  }

  shapeFor(fish: PlacedFish): { w: number; h: number } {
    const shape = shapeOf(fish.speciesId, fish.rot);
    return { w: shape[0].length, h: shape.length };
  }

  persist(): boolean {
    return saveGame(this.state);
  }

  debug = {
    setMinutes: (minutes: number) => {
      this.state.minutes = clamp(minutes, 0, 1439);
      this.wasNight = isNight(this.state.minutes);
      this.bump();
    },
    addMoney: (amount: number) => {
      this.state.money += amount;
      this.bump();
    },
  };
}

const HINTS = [
  'Segle nach rechts aus dem Hafen. Pfeiltasten oder A und D, auf dem Touchscreen die großen Tasten.',
  'Wirf die Leine aus: Tippe ins Wasser oder auf „Auswerfen“. Flach ist ein guter Anfang.',
  'Wenn „Anhauen!“ erscheint, tippe sofort.',
  'Halte den grünen Bereich auf dem Fisch. Gedrückt halten hebt ihn, loslassen senkt ihn.',
  'Der Fang liegt im Laderaum. Fische haben Formen — schiebe sie ins Gitter, tippe zum Aufnehmen.',
  'Segle zurück zum Steg und lege an. Bei Hanne verkaufst du den Fang und kaufst den Motor.',
];

function biteBase(rarity: Species['rarity']): number {
  if (rarity === 'common') return 1.05;
  if (rarity === 'uncommon') return 0.9;
  if (rarity === 'rare') return 0.74;
  return 0.62;
}

export let activeSession: Session | null = null;

export function setActiveSession(session: Session | null): void {
  activeSession = session;
}
