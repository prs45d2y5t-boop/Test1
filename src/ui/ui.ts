import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { newGame } from '../core/state';
import type { Band, GameEvent, ModalId, PlacedFish, UpgradeId } from '../core/types';
import { NPCS, dialogLines, lightReaction, openingLine, presence, spotLabel, type NpcId } from '../data/npcs';
import { SPECIES, getSpecies } from '../data/species';
import { UPGRADES } from '../data/upgrades';
import { BAND_LABEL, DOCK_X, WORLD_WIDTH, bandAllowed, zoneAt } from '../data/zones';
import { fishValue } from '../economy/economy';
import { holdDims } from '../inventory/hold';
import { NET_REACH_X, NET_REACH_Y } from '../diving/diving';
import { holdButton, keys } from '../input/input';
import { clearSave, hasSave, loadGame } from '../save/save';
import { Session, activeSession, setActiveSession } from '../session/session';
import { dayPhase, formatClock, isNight } from '../time/clock';
import { fishIcon } from '../art/sprites';
import dayUrl from '../assets/tag.jpg';
import nightUrl from '../assets/nacht.jpg';
import fishUrl from '../assets/fische.jpg';

const CELL = 46;
const qaTest = new URLSearchParams(window.location.search).get('test') === '1';
let phaser: Phaser.Game | null = null;
let renderedRevision = -1;
let journalFocus = '';
let harborNpc: NpcId = 'hanne';
let harborLine = 0;
let harborOpen = false;
let drag: { uid: string; moved: boolean; x: number; y: number } | null = null;

export function mountUi(game: Phaser.Game): void {
  phaser = game;
  const ui = document.getElementById('ui');
  if (!ui) return;
  ui.style.setProperty('--title-day', `url("${dayUrl}")`);
  ui.style.setProperty('--title-night', `url("${nightUrl}")`);
  ui.innerHTML = markup();
  const title = document.getElementById('title');
  if (title) {
    title.style.backgroundImage = `linear-gradient(to top, rgba(6,10,16,.94), rgba(6,10,16,.2)), url("${dayUrl}")`;
    const night = title.querySelector('.night') as HTMLElement | null;
    if (night) night.style.backgroundImage = `url("${nightUrl}")`;
  }
  bindStatic();
  showTitle();
}

export function syncUi(session: Session): void {
  const ui = document.getElementById('ui');
  if (!ui) return;
  ui.classList.add('playing');
  setText('hud-day', `Tag ${session.state.day}`);
  setText('hud-clock', formatClock(session.state.minutes));
  setText('hud-phase', dayPhase(session.state.minutes));
  setText('hud-zone', session.zoneLabel());
  setText('hud-money', `${session.state.money} Taler`);
  setText('hud-objective', session.objectiveText());
  const boat = document.getElementById('map-boat');
  if (boat) boat.style.left = `${(session.state.boatX / WORLD_WIDTH) * 100}%`;
  const panic = document.getElementById('panic');
  const showPanic = session.state.panic > 1 || (isNight(session.state.minutes) && zoneAt(session.state.boatX) !== 'harbor');
  panic?.classList.toggle('on', showPanic);
  const fill = document.querySelector('#panic b') as HTMLElement | null;
  if (fill) fill.style.width = `${session.state.panic}%`;
  const hint = session.hint();
  const hintEl = document.getElementById('hint');
  hintEl?.classList.toggle('on', Boolean(hint) && !session.modal);
  setText('hint-text', hint ?? '');
  const objective = document.getElementById('hud-objective');
  if (objective) objective.style.display = hint && !session.modal ? 'none' : 'block';
  updateAction(session);
  updateDepths(session);
  updateReel(session);
  updateHand(session);
  updateDive(session);
  const side = document.getElementById('side-buttons');
  const controls = document.getElementById('controls');
  const hide = Boolean(session.modal);
  if (side) side.style.visibility = hide ? 'hidden' : 'visible';
  if (controls) controls.style.visibility = hide ? 'hidden' : 'visible';
  if (session.revision !== renderedRevision) {
    renderModal(session);
    renderedRevision = session.revision;
  }
  publish(session);
}

export function uiEvent(event: GameEvent): void {
  if (event.type === 'toast' && event.text) flash('toast', event.text);
  if (event.type === 'banner' && event.text) flash('banner', event.text);
}

function markup(): string {
  return `
    <div id="title">
      <div class="night"></div>
      <div class="title-copy">
        <p class="eyebrow">Leuchtholm</p>
        <h1>Tiefenfang</h1>
        <p class="lede">Du hast den Kutter deines Onkels geerbt. Im Hafen von Leuchtholm sagt man: wer nachts draußen bleibt, holt mehr als nur Beute.</p>
        <div class="title-actions">
          <button type="button" id="btn-new" class="primary">Neues Spiel</button>
          <button type="button" id="btn-continue" class="ghost">Fortsetzen</button>
          <button type="button" id="btn-how" class="ghost">Steuerung</button>
        </div>
        <div id="confirm-new" hidden>
          <p>Der bisherige Spielstand wird überschrieben.</p>
          <div class="confirm-row">
            <button type="button" id="btn-overwrite" class="danger">Überschreiben</button>
            <button type="button" id="btn-cancel-new" class="ghost">Abbrechen</button>
          </div>
        </div>
      </div>
    </div>
    <header id="hud">
      <div class="hud-main">
        <div class="hud-cluster">
          <span class="pill" id="hud-day"></span>
          <span class="pill" id="hud-clock"></span>
          <span class="pill" id="hud-phase"></span>
          <span class="pill" id="hud-zone"></span>
        </div>
        <div id="map" aria-hidden="true"><i data-z="harbor"></i><i data-z="bay"></i><i data-z="reef"></i><i data-z="trench"></i><b id="map-boat"></b></div>
        <div id="hud-objective"></div>
        <div id="panic"><span>Unruhe</span><div class="bar"><b></b></div></div>
      </div>
      <div class="hud-cluster">
        <span class="pill" id="hud-money"></span>
        <button type="button" id="btn-mute" class="icon-btn" aria-label="Ton">Ton</button>
        <button type="button" id="btn-menu" class="icon-btn">Menü</button>
      </div>
    </header>
    <div id="hint"><p id="hint-text"></p><button type="button" id="hint-hide" class="ghost">Verstanden</button></div>
    <div id="banner"></div>
    <div id="toast"></div>
    <div id="oxygen" aria-label="Sauerstoff"><b></b></div>
    <div id="reel">
      <div class="meters">
        <div>Schnur<div class="bar"><b id="reel-line"></b></div></div>
        <div>Fang<div class="bar"><b id="reel-progress"></b></div></div>
        <p class="muted">Halten hebt den grünen Bereich, loslassen senkt ihn.</p>
      </div>
      <div class="track" id="reel-track">
        <div class="zone" id="reel-zone"></div>
        <div class="fishmark" id="reel-fish"><img alt="" /></div>
      </div>
    </div>
    <div id="hand-tray">
      <img id="hand-img" alt="" />
      <div>
        <strong id="hand-name"></strong>
        <div class="actions">
          <button type="button" id="hand-rotate" class="ghost">Drehen</button>
          <button type="button" id="hand-release" class="danger">Freilassen</button>
        </div>
      </div>
    </div>
    <div id="side-buttons">
      <button type="button" id="btn-hold">Laderaum</button>
      <button type="button" id="btn-journal">Tagebuch</button>
      <button type="button" id="btn-dive">Tauchen</button>
      <button type="button" id="btn-surface" hidden>Auftauchen</button>
    </div>
    <div id="controls">
      <button type="button" id="btn-left" class="sail" aria-label="Nach links">◀</button>
      <div class="stack">
        <div class="depths">
          <button type="button" id="depth-shallow">Flach</button>
          <button type="button" id="depth-mid">Mittel</button>
          <button type="button" id="depth-deep">Tief</button>
        </div>
        <div class="depths" id="dive-move" hidden>
          <button type="button" id="btn-up">Auf</button>
          <button type="button" id="btn-down">Ab</button>
        </div>
        <button type="button" id="btn-action" class="primary">Auswerfen</button>
      </div>
      <button type="button" id="btn-right" class="sail" aria-label="Nach rechts">▶</button>
    </div>
    <div id="modal-root"></div>
  `;
}

function bindStatic(): void {
  on('btn-new', () => {
    audio.ensure();
    if (hasSave()) {
      document.getElementById('confirm-new')?.removeAttribute('hidden');
      return;
    }
    begin('new');
  });
  on('btn-overwrite', () => begin('new'));
  on('btn-cancel-new', () => document.getElementById('confirm-new')?.setAttribute('hidden', ''));
  on('btn-continue', () => {
    audio.ensure();
    begin('continue');
  });
  on('btn-how', () => {
    const host = document.getElementById('modal-root');
    if (host) host.innerHTML = controlsMarkup(true);
  });
  on('btn-menu', () => activeSession?.openModal('pause'));
  on('btn-mute', () => {
    const wasMuted = audio.muted;
    const muted = audio.toggle();
    setText('btn-mute', muted ? 'Stumm' : 'Ton');
    if (wasMuted) audio.play('ui');
  });
  on('btn-hold', () => activeSession?.openModal('inventory'));
  on('btn-journal', () => activeSession?.openModal('journal'));
  on('btn-dive', () => activeSession?.startDive());
  on('btn-surface', () => activeSession?.endDive('surface'));
  on('hint-hide', () => activeSession?.dismissHint());
  on('hand-rotate', () => activeSession?.rotateHand());
  on('hand-release', () => activeSession?.releaseHand());
  for (const band of ['shallow', 'mid', 'deep'] as const) {
    on(`depth-${band}`, () => activeSession?.setBand(band));
  }
  const left = document.getElementById('btn-left');
  const right = document.getElementById('btn-right');
  const up = document.getElementById('btn-up');
  const down = document.getElementById('btn-down');
  const action = document.getElementById('btn-action');
  if (left) holdButton(left, () => { keys.left = true; }, () => { keys.left = false; });
  if (right) holdButton(right, () => { keys.right = true; }, () => { keys.right = false; });
  if (up) holdButton(up, () => { keys.up = true; }, () => { keys.up = false; });
  if (down) holdButton(down, () => { keys.down = true; }, () => { keys.down = false; });
  if (action) {
    holdButton(
      action,
      () => {
        audio.ensure();
        const session = activeSession;
        if (!session) return;
        if (session.diver || session.fishing.phase === 'bite' || session.fishing.phase === 'idle') keys.actionQueued = true;
        if (session.fishing.phase === 'reeling' || session.fishing.phase === 'bite') keys.holding = true;
      },
      () => { keys.holding = false; },
    );
  }
  const reel = document.getElementById('reel');
  if (reel) {
    holdButton(reel, () => { keys.holding = true; }, () => { keys.holding = false; });
  }
  const modal = document.getElementById('modal-root');
  modal?.addEventListener('click', onModalClick);
  modal?.addEventListener('pointerdown', onModalDown);
  modal?.addEventListener('pointermove', onModalMove);
  window.addEventListener('pointerup', onModalUp);
  setText('btn-mute', audio.muted ? 'Stumm' : 'Ton');
  const cont = document.getElementById('btn-continue');
  if (cont) cont.toggleAttribute('hidden', !hasSave());
}

function begin(kind: 'new' | 'continue'): void {
  audio.ensure();
  const state = kind === 'continue' ? (loadGame() ?? newGame()) : newGame();
  const session = new Session(state);
  setActiveSession(session);
  session.persist();
  if (!phaser) return;
  if (phaser.scene.isActive('sea') || phaser.scene.isSleeping('sea')) phaser.scene.stop('sea');
  phaser.scene.start('sea');
  document.getElementById('title')?.setAttribute('hidden', '');
  document.getElementById('ui')?.classList.add('playing');
  renderedRevision = -1;
  syncUi(session);
}

export function handleCommand(command: string): void {
  const session = activeSession;
  audio.ensure();
  if (command === 'close') {
    audio.play('ui');
    if (session?.modal) session.closeModal();
    else if (!session) document.getElementById('modal-root')!.innerHTML = '';
    return;
  }
  if (!session) return;
  if (command.startsWith('band:')) session.setBand(command.slice(5) as Band);
  else if (command === 'harbor') session.openHarbor();
  else if (command === 'inventory') session.modal === 'inventory' ? session.closeModal() : session.openModal('inventory');
  else if (command === 'journal') session.modal === 'journal' ? session.closeModal() : session.openModal('journal');
  else if (command === 'rotate') session.rotateHand();
  else if (command === 'mute') {
    if (!audio.muted) audio.play('ui');
    const wasMuted = audio.muted;
    const muted = audio.toggle();
    setText('btn-mute', muted ? 'Stumm' : 'Ton');
    if (wasMuted) audio.play('ui');
    return;
  }
  audio.play('ui');
}

function showTitle(): void {
  document.getElementById('title')?.removeAttribute('hidden');
  document.getElementById('ui')?.classList.remove('playing');
  document.getElementById('btn-continue')?.toggleAttribute('hidden', !hasSave());
  document.getElementById('confirm-new')?.setAttribute('hidden', '');
}

function updateAction(session: Session): void {
  const button = document.getElementById('btn-action');
  if (!button) return;
  let label = 'Auswerfen';
  if (session.diver) label = 'Netz';
  else if (session.state.boatX < DOCK_X && session.fishing.phase === 'idle') label = 'Anlegen';
  else if (session.fishing.phase === 'dropping') label = 'Leine sinkt…';
  else if (session.fishing.phase === 'waiting') label = 'Warte auf Biss…';
  else if (session.fishing.phase === 'bite') label = 'ANHAUEN!';
  else if (session.fishing.phase === 'reeling') label = 'Einholen';
  button.textContent = label;
  button.classList.toggle('pulse', session.fishing.phase === 'bite');
}

function updateDepths(session: Session): void {
  const diving = Boolean(session.diver);
  document.getElementById('dive-move')?.toggleAttribute('hidden', !diving);
  document.querySelector('.depths')?.toggleAttribute('hidden', diving);
  (['shallow', 'mid', 'deep'] as const).forEach((band) => {
    const button = document.getElementById(`depth-${band}`);
    if (!button) return;
    const allowed = bandAllowed(band, session.state.upgrades.line);
    button.classList.toggle('on', session.selectedBand === band);
    button.toggleAttribute('disabled', !allowed);
    button.textContent = allowed ? BAND_LABEL[band] : `${BAND_LABEL[band]} · zu kurz`;
  });
}

function updateReel(session: Session): void {
  const reel = session.fishing.reel;
  const panel = document.getElementById('reel');
  const show = session.fishing.phase === 'reeling' && reel && !session.modal;
  panel?.classList.toggle('on', Boolean(show));
  if (!show || !reel) return;
  const zone = document.getElementById('reel-zone');
  const fish = document.getElementById('reel-fish');
  const line = document.getElementById('reel-line');
  const progress = document.getElementById('reel-progress');
  if (zone) {
    zone.style.top = `${(reel.zoneY - reel.zoneH / 2) * 100}%`;
    zone.style.height = `${reel.zoneH * 100}%`;
  }
  if (fish) fish.style.top = `${reel.fishY * 100}%`;
  const img = fish?.querySelector('img');
  if (img && session.fishing.species) img.src = fishIcon(session.fishing.species.id);
  if (line) line.style.width = `${reel.line}%`;
  if (progress) progress.style.width = `${reel.progress}%`;
}

function updateHand(session: Session): void {
  const tray = document.getElementById('hand-tray');
  tray?.classList.toggle('on', Boolean(session.hand) && session.modal !== 'inventory');
  if (!session.hand) return;
  const img = document.getElementById('hand-img') as HTMLImageElement | null;
  if (img) img.src = fishIcon(session.hand.speciesId);
  setText('hand-name', getSpecies(session.hand.speciesId).name);
}

function updateDive(session: Session): void {
  const oxygen = document.getElementById('oxygen');
  oxygen?.classList.toggle('on', Boolean(session.diver));
  const fill = oxygen?.querySelector('b') as HTMLElement | null;
  if (fill && session.diver) fill.style.height = `${session.diver.oxygen}%`;
  document.getElementById('btn-dive')?.toggleAttribute('hidden', !session.canDive());
  document.getElementById('btn-surface')?.toggleAttribute('hidden', !session.diver);
}

function renderBody(session: Session, modal: ModalId): string {
  if (modal === 'inventory') return inventoryMarkup(session);
  if (modal === 'journal') return journalMarkup(session);
  if (modal === 'harbor') return harborMarkup(session);
  if (modal === 'controls') return controlsMarkup(false);
  return pauseMarkup();
}

function renderModal(session: Session): void {
  const host = document.getElementById('modal-root');
  if (!host) return;
  if (!session.modal) {
    harborOpen = false;
    host.innerHTML = '';
    return;
  }
  if (session.modal === 'harbor' && !harborOpen) {
    const night = isNight(session.state.minutes);
    const witnessed = Boolean(session.state.flags.witnessedLight);
    harborNpc = 'hanne';
    harborLine = openingLine('hanne', night, witnessed, {
      cargo: session.state.inventory.length > 0,
      lantern: session.state.upgrades.lantern > 0,
    });
    harborOpen = true;
  } else if (session.modal !== 'harbor') harborOpen = false;
  const body = renderBody(session, session.modal);
  host.innerHTML = `<div class="backdrop"><div class="panel" role="dialog">${body}</div></div>`;
}

function inventoryMarkup(session: Session): string {
  const dims = holdDims(session.state.upgrades.hold);
  const cells = Array.from({ length: dims.cols * dims.rows }, (_, index) => {
    const x = index % dims.cols;
    const y = Math.floor(index / dims.cols);
    return `<button type="button" class="cell" data-x="${x}" data-y="${y}" aria-label="Platz ${x + 1},${y + 1}"></button>`;
  }).join('');
  const pieces = session.state.inventory.map((fish) => pieceMarkup(fish)).join('');
  const hand = session.hand
    ? `<div class="detail"><img src="${fishIcon(session.hand.speciesId)}" alt="" width="96" /> <strong>${esc(getSpecies(session.hand.speciesId).name)}</strong> in der Hand. Tippe ein Feld oder drehe ihn.
        <div class="actions"><button type="button" class="ghost" data-act="rotate">Drehen</button><button type="button" class="danger" data-act="release">Freilassen</button></div></div>`
    : '<p class="muted">Tippe einen Fisch an, um ihn aufzunehmen. Ziehe ihn, um ihn zu verschieben.</p>';
  return `<h2>Laderaum</h2><p class="muted">${dims.cols}×${dims.rows} · ${session.state.inventory.length} Fische · ${session.cargoWorth()} Taler</p>
    <div class="hold" id="hold" style="width:${dims.cols * CELL}px;height:${dims.rows * CELL}px">
      <div class="cells" style="grid-template-columns:repeat(${dims.cols}, ${CELL}px);grid-auto-rows:${CELL}px">${cells}</div>
      ${pieces}
    </div>${hand}
    <div class="actions"><button type="button" class="ghost" data-act="close">Schließen</button></div>`;
}

function pieceMarkup(fish: PlacedFish): string {
  const size = activeSession?.shapeFor(fish) ?? { w: 1, h: 1 };
  const species = getSpecies(fish.speciesId);
  return `<button type="button" class="piece" data-uid="${fish.uid}" style="left:${fish.x * CELL}px;top:${fish.y * CELL}px;width:${size.w * CELL - 4}px;height:${size.h * CELL - 4}px">
    <img src="${fishIcon(fish.speciesId)}" alt="" /><small>${esc(species.name)}</small></button>`;
}

function journalMarkup(session: Session): string {
  const cards = SPECIES.map((species) => {
    const known = session.state.journal[species.id];
    if (!known) {
      return `<button type="button" class="card unknown" data-act="focus" data-arg="${species.id}"><img src="${fishIcon(species.id)}" alt="" /><strong>???</strong><br><span class="muted">${esc(zoneLabel(species.zone))}</span></button>`;
    }
    return `<button type="button" class="card" data-act="focus" data-arg="${species.id}"><img src="${fishIcon(species.id)}" alt="" /><strong>${esc(species.name)}</strong><br><span class="muted">${known.caught}× · bester Fang ${known.best}</span></button>`;
  }).join('');
  const focus = journalFocus ? getSpecies(journalFocus) : null;
  const known = focus ? session.state.journal[focus.id] : null;
  const detail = focus && known
    ? `<div class="detail"><h3>${esc(focus.name)}</h3><p>${esc(focus.flavor)}</p><p class="muted">${esc(zoneLabel(focus.zone))} · ${esc(BAND_LABEL[focus.band])} · ${esc(whenLabel(focus.when))} · ${focus.value} Taler</p></div>`
    : focus
      ? `<div class="detail"><p>Noch nicht gefangen. ${esc(zoneLabel(focus.zone))}, ${esc(BAND_LABEL[focus.band])}.</p></div>`
      : '';
  const stats = session.state.stats;
  return `<img class="journal-banner" src="${fishUrl}" alt="Fischtafel" /><h2>Tagebuch</h2>
    <p class="muted">${Object.keys(session.state.journal).length} von ${SPECIES.length} Arten · ${stats.caught} Fänge · ${stats.nights} Nächte · ${stats.earned} Taler verdient</p>
    <div class="journal-grid">${cards}</div>${detail}
    <div class="actions"><button type="button" class="ghost" data-act="close">Schließen</button></div>`;
}

function harborMarkup(session: Session): string {
  const night = isNight(session.state.minutes);
  const witnessed = Boolean(session.state.flags.witnessedLight);
  const npc = NPCS.find((entry) => entry.id === harborNpc) ?? NPCS[0];
  const lines = dialogLines(npc.id, witnessed);
  const line = lines[harborLine % lines.length] ?? lines[0];
  const nav = NPCS.map((entry) => {
    const on = entry.id === npc.id ? ' on' : '';
    return `<button type="button" class="npc${on}" data-act="npc" data-arg="${entry.id}"><strong>${esc(entry.name)}</strong><small>${esc(spotLabel(entry.id, night))}</small></button>`;
  }).join('');
  const story = witnessed ? storyMarkup(session, night) : '';
  const talk = `<div class="detail"><p class="muted">${esc(npc.role)} · ${esc(npc.place)}</p><p class="speech">„${esc(line)}“</p><p class="muted">${esc(presence(npc.id, night))}</p>
    <div class="actions"><button type="button" class="ghost" data-act="npc-next">Weiter</button></div></div>`;
  const shop = npc.id === 'hanne' ? hanneShop(session) : npc.id === 'arne' ? `<h3>Laterne</h3>${upgradeRows(session, ['lantern'])}` : '';
  const evening = session.state.minutes < 18 * 60 + 30;
  return `<h2>Hafen von Leuchtholm</h2><p>${session.state.money} Taler an Bord.</p>
    ${story}
    <div class="npc-nav">${nav}</div>
    ${talk}
    ${shop}
    <h3>Zeit</h3>
    <div class="actions">
      ${evening ? '<button type="button" class="ghost" data-act="evening">Bis zum Abend warten</button>' : ''}
      <button type="button" class="ghost" data-act="sleep">Schlafen bis zum Morgen</button>
      <button type="button" class="ghost" data-act="close">Weitersegeln</button>
    </div>`;
}

function storyMarkup(session: Session, night: boolean): string {
  const bySilke = session.state.flags.lightSpeakerSet ? Boolean(session.state.flags.lightBySilke) : night;
  const reaction = lightReaction(bySilke);
  return `<aside class="story-moment"><p class="muted">${esc(reaction.speaker)}, im Hafen</p><p class="speech">„${esc(reaction.line)}“</p></aside>`;
}

function hanneShop(session: Session): string {
  const worth = session.cargoWorth();
  const fish = session.state.inventory
    .map((entry) => {
      const species = getSpecies(entry.speciesId);
      return `<div class="row"><span>${esc(species.name)}${entry.caughtAtNight ? ' · Nacht' : ''}</span><span>${fishValue(species, entry.caughtAtNight)} Taler</span></div>`;
    })
    .join('');
  const gear = upgradeRows(session, ['engine', 'line', 'rod', 'hold', 'mask']);
  return `<h3>Fang</h3>
    ${fish || '<p class="muted">Der Laderaum ist leer.</p>'}
    <div class="actions"><button type="button" class="primary" data-act="sell">Alles verkaufen (${worth} Taler)</button></div>
    <h3>Ausrüstung</h3>${gear}`;
}

function upgradeRows(session: Session, ids: UpgradeId[]): string {
  return ids.map((id) => {
    const upgrade = UPGRADES.find((entry) => entry.id === id);
    if (!upgrade) return '';
    const level = session.state.upgrades[upgrade.id];
    const maxed = level >= upgrade.max;
    const price = maxed ? '— ' : `${upgrade.prices[level]} Taler`;
    const next = maxed ? 'Ausgebaut.' : upgrade.levels[level];
    return `<div class="row"><div><strong>${esc(upgrade.name)}</strong> · Stufe ${level}/${upgrade.max}<br><span class="muted">${esc(upgrade.blurb)} ${esc(next)}</span></div>
      <button type="button" class="primary" data-act="buy" data-arg="${upgrade.id}" ${maxed ? 'disabled' : ''}>${price}</button></div>`;
  }).join('');
}

function pauseMarkup(): string {
  return `<h2>Pause</h2>
    <div class="actions">
      <button type="button" class="primary" data-act="close">Weiterspielen</button>
      <button type="button" class="ghost" data-act="controls">Steuerung</button>
      <button type="button" class="ghost" data-act="journal">Tagebuch</button>
      <button type="button" class="ghost" data-act="mute">Ton an oder aus</button>
      <button type="button" class="danger" data-act="wipe">Spielstand löschen</button>
      <button type="button" class="ghost" data-act="title">Zum Titel</button>
    </div>
    <p class="muted">Der Fortschritt speichert sich von selbst in diesem Browser.</p>`;
}

function controlsMarkup(fromTitle: boolean): string {
  return `<h2>Steuerung</h2>
    <div class="row"><div><strong>Segeln</strong><br><span class="muted">A und D oder die Pfeiltasten. Auf dem Touchscreen die großen Tasten links und rechts.</span></div></div>
    <div class="row"><div><strong>Angeln</strong><br><span class="muted">Leertaste, die Taste Auswerfen oder ein Tipp ins Wasser. 1, 2 und 3 wählen die Tiefe.</span></div></div>
    <div class="row"><div><strong>Anhauen und einholen</strong><br><span class="muted">Beim Zucken sofort tippen. Danach gedrückt halten, damit der grüne Bereich steigt.</span></div></div>
    <div class="row"><div><strong>Laderaum und Tagebuch</strong><br><span class="muted">I und J. R dreht den Fisch in der Hand. E legt am Steg an. Dort sind Hanne, Arne, Piet und Silke.</span></div></div>
    <div class="row"><div><strong>Tauchen</strong><br><span class="muted">Mit Taucherbrille am Riff. W und S oder Auf und Ab. Netz fängt Fische in der Nähe. Die Luft ist knapp.</span></div></div>
    <div class="row"><div><strong>Nacht</strong><br><span class="muted">Ab 20 Uhr steigt die Unruhe auf See. Die Laterne dämpft sie. Im Hafen bist du sicher.</span></div></div>
    <div class="actions"><button type="button" class="primary" data-act="${fromTitle ? 'dismiss' : 'close'}">Schließen</button></div>`;
}

function onModalClick(event: Event): void {
  const target = (event.target as HTMLElement).closest('[data-act]') as HTMLElement | null;
  if (!target) return;
  const act = target.dataset.act ?? '';
  const arg = target.dataset.arg ?? '';
  const session = activeSession;
  audio.ensure();
  if (act === 'mute') {
    if (!audio.muted) audio.play('ui');
  } else if (act !== 'sell' && act !== 'buy') {
    audio.play('ui');
  }
  if (act === 'dismiss') {
    document.getElementById('modal-root')!.innerHTML = '';
    return;
  }
  if (!session) return;
  if (act === 'close') session.closeModal();
  else if (act === 'sell') session.sellCargo();
  else if (act === 'buy') session.buy(arg as UpgradeId);
  else if (act === 'sleep') session.sleep();
  else if (act === 'evening') session.waitForEvening();
  else if (act === 'rotate') session.rotateHand();
  else if (act === 'release') session.releaseHand();
  else if (act === 'focus') {
    journalFocus = arg;
    session.bump();
  } else if (act === 'npc' && NPCS.some((npc) => npc.id === arg)) {
    const id = arg as NpcId;
    harborNpc = id;
    harborLine = openingLine(id, isNight(session.state.minutes), Boolean(session.state.flags.witnessedLight), {
      cargo: session.state.inventory.length > 0,
      lantern: session.state.upgrades.lantern > 0,
    });
    session.bump();
  } else if (act === 'npc-next') {
    const lines = dialogLines(harborNpc, Boolean(session.state.flags.witnessedLight));
    harborLine = (harborLine + 1) % lines.length;
    session.bump();
  } else if (act === 'controls') session.openModal('controls');
  else if (act === 'journal') session.openModal('journal');
  else if (act === 'mute') {
    const wasMuted = audio.muted;
    const muted = audio.toggle();
    setText('btn-mute', muted ? 'Stumm' : 'Ton');
    session.toast(muted ? 'Ton aus.' : 'Ton an.');
    if (wasMuted) audio.play('ui');
  } else if (act === 'wipe') {
    clearSave();
    setActiveSession(null);
    phaser?.scene.stop('sea');
    document.getElementById('modal-root')!.innerHTML = '';
    showTitle();
  } else if (act === 'title') {
    setActiveSession(null);
    phaser?.scene.stop('sea');
    document.getElementById('modal-root')!.innerHTML = '';
    showTitle();
  }
  if (activeSession) syncUi(activeSession);
}

function onModalDown(event: PointerEvent): void {
  const piece = (event.target as HTMLElement).closest('.piece') as HTMLElement | null;
  if (!piece) return;
  drag = { uid: piece.dataset.uid ?? '', moved: false, x: event.clientX, y: event.clientY };
}

function onModalMove(event: PointerEvent): void {
  if (!drag) return;
  if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 8) drag.moved = true;
}

function onModalUp(event: PointerEvent): void {
  if (!drag || !activeSession) {
    drag = null;
    return;
  }
  const cell = cellFromPoint(event.clientX, event.clientY);
  audio.play('ui');
  if (drag.moved && cell) activeSession.moveFish(drag.uid, cell.x, cell.y);
  else if (!drag.moved) activeSession.pickUp(drag.uid);
  drag = null;
  syncUi(activeSession);
}

document.addEventListener('pointerup', (event) => {
  if (drag) return;
  const cell = (event.target as HTMLElement).closest?.('.cell') as HTMLElement | null;
  if (!cell || !activeSession?.hand) return;
  audio.play('ui');
  activeSession.placeHand(Number(cell.dataset.x), Number(cell.dataset.y));
  syncUi(activeSession);
});

function cellFromPoint(x: number, y: number): { x: number; y: number } | null {
  const hold = document.getElementById('hold');
  if (!hold) return null;
  const rect = hold.getBoundingClientRect();
  if (x < rect.left || y < rect.top || x > rect.right || y > rect.bottom) return null;
  return { x: Math.floor((x - rect.left) / CELL), y: Math.floor((y - rect.top) / CELL) };
}

function flash(id: string, text: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
}

function setText(id: string, text: string): void {
  const el = document.getElementById(id);
  if (el && el.textContent !== text) el.textContent = text;
}

function on(id: string, fn: () => void): void {
  document.getElementById(id)?.addEventListener('click', (event) => {
    event.preventDefault();
    audio.ensure();
    audio.play('ui');
    fn();
  });
}

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);
}

function zoneLabel(zone: string): string {
  if (zone === 'bay') return 'Bucht';
  if (zone === 'reef') return 'Riff';
  return 'Rinne';
}

function whenLabel(when: string): string {
  if (when === 'night') return 'nur nachts';
  if (when === 'day') return 'tagsüber';
  return 'Tag und Nacht';
}

function publish(session: Session): void {
  window.__tiefenfang = {
    get phase() { return session.fishing.phase; },
    get boatX() { return session.state.boatX; },
    get money() { return session.state.money; },
    get zone() { return zoneAt(session.state.boatX); },
    get reel() { return session.fishing.reel; },
    get inventory() { return session.state.inventory.length; },
    get species() { return session.state.inventory.map((fish) => fish.speciesId); },
    get journal() { return Object.keys(session.state.journal).length; },
    get panic() { return session.state.panic; },
    get minutes() { return session.state.minutes; },
    get day() { return session.state.day; },
    get nights() { return session.state.stats.nights; },
    get upgrades() { return { ...session.state.upgrades }; },
    get modal() { return session.modal; },
    get hand() { return session.hand?.speciesId ?? null; },
    get diving() { return Boolean(session.diver); },
    get oxygen() { return session.diver?.oxygen ?? 0; },
    setHolding(held: boolean) { keys.holding = held; },
    debug: session.debug,
  };
  if (!qaTest || !window.__tiefenfang) return;
  Object.defineProperties(window.__tiefenfang, {
    diverX: { enumerable: true, get: () => session.diver?.x ?? null },
    diverY: { enumerable: true, get: () => session.diver?.y ?? null },
    netReachX: { enumerable: true, value: NET_REACH_X },
    netReachY: { enumerable: true, value: NET_REACH_Y },
    journalIds: { enumerable: true, get: () => Object.keys(session.state.journal) },
    fish: {
      enumerable: true,
      get: () => session.ambient.map((fish) => ({
        id: fish.id,
        speciesId: fish.speciesId,
        x: fish.x,
        y: fish.y,
        aberrant: fish.aberrant,
      })),
    },
  });
}

declare global {
  interface Window {
    __tiefenfang?: {
      phase: string;
      boatX: number;
      money: number;
      zone: string;
      reel: Session['fishing']['reel'];
      inventory: number;
      species: string[];
      journal: number;
      panic: number;
      minutes: number;
      day: number;
      nights: number;
      upgrades: Session['state']['upgrades'];
      modal: string | null;
      hand: string | null;
      diving: boolean;
      oxygen: number;
      setHolding: (held: boolean) => void;
      debug: Session['debug'];
    };
  }
}
