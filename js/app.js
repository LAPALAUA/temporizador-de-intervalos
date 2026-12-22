/* Orquestador de MultiCrono: cuadrícula dinámica, Wake Lock permanente, bloqueo táctil, volumen y Modo TV */
(function (global) {
  'use strict';

  const Presets = global.MultiCronoPresets;
  const Audio = global.MultiCronoAudio;
  const Storage = global.MultiCronoStorage;
  const Engine = global.MultiCronoEngine;

  const parametrosUrl = new URLSearchParams(global.location.search);
  const esEspejoTv = parametrosUrl.get('modo') === 'tv';
  const iniciarVistaMovil = !esEspejoTv && parametrosUrl.get('vista') === 'movil';

  const estado = {
    timers: [],
    muted: false,
    volume: 0.85,
    intensity: 2,
    keepAwake: true,
    locked: false,
    tvMode: esEspejoTv,
    mobilePreview: iniciarVistaMovil,
    chromeHidden: false,
    sessions: [],
    editingId: null,
    undoFn: null,
    undoTimeoutId: null,
    rafId: null,
    bgIntervalId: null,
    wakeLock: null,
    wakeLockPendiente: false,
    holdTimerId: null,
    sse: null,
    syncTimeoutId: null,
  };

  const nodosBloque = new Map();

  const dom = {
    grid: document.getElementById('timer-grid'),
    countValue: document.getElementById('count-value'),
    btnCountDec: document.getElementById('btn-count-dec'),
    btnCountInc: document.getElementById('btn-count-inc'),
    btnMasterToggle: document.getElementById('btn-master-toggle'),
    btnMasterReset: document.getElementById('btn-master-reset'),
    btnLockScreen: document.getElementById('btn-lock-screen'),
    btnMobilePreview: document.getElementById('btn-mobile-preview'),
    btnTv: document.getElementById('btn-tv'),
    btnSessions: document.getElementById('btn-sessions'),
    btnMuteToggle: document.getElementById('btn-mute-toggle'),
    volumeSlider: document.getElementById('volume-slider'),
    volumeValue: document.getElementById('volume-value'),
    btnIntensity: document.getElementById('btn-intensity'),
    btnWakeLock: document.getElementById('btn-wakelock-toggle'),
    wakeLockLabel: document.getElementById('wakelock-label'),
    btnToggleChrome: document.getElementById('btn-toggle-chrome'),
    undoBar: document.getElementById('undo-bar'),
    undoMessage: document.getElementById('undo-message'),
    btnUndo: document.getElementById('btn-undo'),

    lockOverlay: document.getElementById('lock-overlay'),
    btnUnlockHold: document.getElementById('btn-unlock-hold'),
    btnExitTv: document.getElementById('btn-exit-tv'),

    editDialog: document.getElementById('edit-dialog'),
    editForm: document.getElementById('edit-form'),
    editTitle: document.getElementById('edit-dialog-title'),
    btnCloseEdit: document.getElementById('btn-close-edit'),
    editName: document.getElementById('edit-name'),
    editNameHelp: document.getElementById('edit-name-help'),
    editColorPicker: document.getElementById('edit-color-picker'),
    fieldsInterval: document.getElementById('fields-interval'),
    fieldsCountdown: document.getElementById('fields-countdown'),
    intervalPresets: document.getElementById('interval-presets'),
    countdownPresets: document.getElementById('countdown-presets'),
    editWorkMin: document.getElementById('edit-work-min'),
    editWorkSec: document.getElementById('edit-work-sec'),
    editRestMin: document.getElementById('edit-rest-min'),
    editRestSec: document.getElementById('edit-rest-sec'),
    editRounds: document.getElementById('edit-rounds'),
    editInfinite: document.getElementById('edit-infinite'),
    editPrep: document.getElementById('edit-prep'),
    editTimeHelp: document.getElementById('edit-time-help'),
    editCdMin: document.getElementById('edit-cd-min'),
    editCdSec: document.getElementById('edit-cd-sec'),
    editCountdownHelp: document.getElementById('edit-countdown-help'),
    editSound: document.getElementById('edit-sound'),
    btnTestSound: document.getElementById('btn-test-sound'),
    editFinalCount: document.getElementById('edit-final-count'),
    editVoice: document.getElementById('edit-voice'),
    btnTestVoice: document.getElementById('btn-test-voice'),
    voiceOptionsPanel: document.getElementById('voice-options-panel'),
    editVoiceWorkPreset: document.getElementById('edit-voice-work-preset'),
    editVoiceRestPreset: document.getElementById('edit-voice-rest-preset'),
    btnTestVoiceWork: document.getElementById('btn-test-voice-work'),
    btnTestVoiceRest: document.getElementById('btn-test-voice-rest'),
    voicePreviewWork: document.getElementById('voice-preview-work'),
    voicePreviewRest: document.getElementById('voice-preview-rest'),
    editVoiceWorkText: document.getElementById('edit-voice-work-text'),
    editVoiceRestText: document.getElementById('edit-voice-rest-text'),
    editVoiceWorkClip: document.getElementById('edit-voice-work-clip'),
    editVoiceRestClip: document.getElementById('edit-voice-rest-clip'),
    btnOpenVoiceLib: document.getElementById('btn-open-voice-lib'),
    btnApplyAll: document.getElementById('btn-apply-all'),
    btnDeleteTimer: document.getElementById('btn-delete-timer'),

    voiceDialog: document.getElementById('voice-dialog'),
    btnCloseVoice: document.getElementById('btn-close-voice'),
    clipNameInput: document.getElementById('clip-name'),
    btnRecordClip: document.getElementById('btn-record-clip'),
    recordTimer: document.getElementById('record-timer'),
    voiceRecordHelp: document.getElementById('voice-record-help'),
    voiceClipsList: document.getElementById('voice-clips-list'),
    voiceClipsEmpty: document.getElementById('voice-clips-empty'),

    sessionsDialog: document.getElementById('sessions-dialog'),
    btnCloseSessions: document.getElementById('btn-close-sessions'),
    saveSessionForm: document.getElementById('save-session-form'),
    sessionNameInput: document.getElementById('session-name'),
    sessionHelp: document.getElementById('session-help'),
    savedSessionsList: document.getElementById('saved-sessions-list'),
    savedSessionsEmpty: document.getElementById('saved-sessions-empty'),
    templateSessionsList: document.getElementById('template-sessions-list'),

    tvDialog: document.getElementById('tv-dialog'),
    btnCloseTv: document.getElementById('btn-close-tv'),
    btnEnterTv: document.getElementById('btn-enter-tv'),
    tvLanSection: document.getElementById('tv-lan-section'),
    tvLanUrl: document.getElementById('tv-lan-url'),
    btnCopyTvUrl: document.getElementById('btn-copy-tv-url'),
    tvCopyHelp: document.getElementById('tv-copy-help'),
  };

  function crearSvgIcono(tipo, size) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const dim = String(size || 16);
    svg.setAttribute('width', dim);
    svg.setAttribute('height', dim);
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');

    if (tipo === 'play') {
      svg.setAttribute('fill', 'currentColor');
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M6 4l15 8-15 8V4z');
      svg.appendChild(p);
    } else if (tipo === 'pause') {
      svg.setAttribute('fill', 'currentColor');
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M6 4h4v16H6V4zm8 0h4v16h-4V4z');
      svg.appendChild(p);
    } else if (tipo === 'reset') {
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      const p1 = document.createElementNS(ns, 'path');
      p1.setAttribute('d', 'M3 12a9 9 0 1 0 3-6.7L3 8');
      const p2 = document.createElementNS(ns, 'path');
      p2.setAttribute('d', 'M3 3v5h5');
      svg.appendChild(p1);
      svg.appendChild(p2);
    } else if (tipo === 'prev') {
      svg.setAttribute('fill', 'currentColor');
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M19 5L9 12l10 7V5zM5 5h2v14H5V5z');
      svg.appendChild(p);
    } else if (tipo === 'next') {
      svg.setAttribute('fill', 'currentColor');
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', 'M5 5l10 7-10 7V5zm12 0h2v14h-2V5z');
      svg.appendChild(p);
    } else if (tipo === 'edit') {
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      const p1 = document.createElementNS(ns, 'path');
      p1.setAttribute('d', 'M12 20h9');
      const p2 = document.createElementNS(ns, 'path');
      p2.setAttribute('d', 'M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z');
      svg.appendChild(p1);
      svg.appendChild(p2);
    } else if (tipo === 'mute-on') {
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      const p1 = document.createElementNS(ns, 'path');
      p1.setAttribute('d', 'M11 5L6 9H2v6h4l5 4V5z');
      const p2 = document.createElementNS(ns, 'path');
      p2.setAttribute('d', 'M22 9l-6 6M16 9l6 6');
      svg.appendChild(p1);
      svg.appendChild(p2);
    } else if (tipo === 'mute-off') {
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      const p1 = document.createElementNS(ns, 'path');
      p1.setAttribute('d', 'M11 5L6 9H2v6h4l5 4V5z');
      const p2 = document.createElementNS(ns, 'path');
      p2.setAttribute('d', 'M15.54 8.46a5 5 0 0 1 0 7.07');
      const p3 = document.createElementNS(ns, 'path');
      p3.setAttribute('d', 'M19.07 4.93a10 10 0 0 1 0 14.14');
      svg.appendChild(p1);
      svg.appendChild(p2);
      svg.appendChild(p3);
    }
    return svg;
  }

  function clonarTemporizadores() {
    return estado.timers.map((t) => Object.assign({}, t));
  }

  function sincronizarConServidorTv() {
    if (esEspejoTv) return;
    if (global.location.protocol !== 'http:' && global.location.protocol !== 'https:') return;
    if (estado.syncTimeoutId) {
      clearTimeout(estado.syncTimeoutId);
    }
    estado.syncTimeoutId = setTimeout(() => {
      estado.syncTimeoutId = null;
      fetch('./api/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timers: estado.timers }),
      }).catch(() => {});
    }, 60);
  }

  function guardarEstado() {
    if (esEspejoTv) return;
    Storage.saveState({
      muted: estado.muted,
      volume: estado.volume,
      intensity: estado.intensity,
      keepAwake: estado.keepAwake,
      timers: estado.timers,
    });
    Storage.syncCountToUrl(estado.timers.length);
    sincronizarConServidorTv();
  }

  /* Mantener pantalla encendida siempre que keepAwake esté activo y la pestaña esté visible */
  function gestionarWakeLock() {
    const debeMantener = estado.keepAwake || estado.tvMode;
    if (debeMantener && document.visibilityState === 'visible') {
      if (!estado.wakeLock && !estado.wakeLockPendiente && global.navigator && global.navigator.wakeLock) {
        estado.wakeLockPendiente = true;
        global.navigator.wakeLock
          .request('screen')
          .then((sentinel) => {
            estado.wakeLock = sentinel;
            sentinel.addEventListener('release', () => {
              estado.wakeLock = null;
            });
          })
          .catch(() => {})
          .finally(() => {
            estado.wakeLockPendiente = false;
          });
      }
    } else if (estado.wakeLock) {
      estado.wakeLock.release().catch(() => {});
      estado.wakeLock = null;
    }
  }

  function dispararEventosAudio(timer, eventos) {
    if (esEspejoTv || !eventos || eventos.length === 0) return;
    eventos.forEach((ev) => {
      Audio.playEvent(timer.sound, ev);
      if (ev === 'work' || ev === 'rest' || ev === 'prep' || ev === 'finish') {
        if (timer.voiceEnabled) {
          /* Dejar terminar el pitido antes de reproducir el mensaje hablado o grabado */
          const esperaMs = (timer.sound === 'beep' && ev === 'work') ? 1150 : 540;
          setTimeout(() => {
            Audio.announceEvent(timer, ev);
          }, esperaMs);
        }
        if (ev === 'finish') {
          Audio.vibrate([120, 70, 120, 70, 180]);
        } else {
          Audio.vibrate([80]);
        }
      }
    });
  }

  function actualizarBarraSuperior() {
    const total = estado.timers.length;
    dom.countValue.textContent = String(total);
    dom.btnCountDec.disabled = total <= 1;
    dom.btnCountInc.disabled = total >= 8;

    const hayCorriendo = estado.timers.some((t) => t.status === 'running');
    const span = document.createElement('span');
    span.className = 'btn__label';
    span.textContent = hayCorriendo ? 'Pausar' : 'Iniciar';
    const wide = document.createElement('span');
    wide.className = 'btn__label--wide';
    wide.textContent = ' todos';
    span.appendChild(wide);

    dom.btnMasterToggle.replaceChildren(crearSvgIcono(hayCorriendo ? 'pause' : 'play'), span);
    dom.btnMasterToggle.setAttribute(
      'aria-label',
      hayCorriendo ? 'Pausar todos los temporizadores' : 'Iniciar todos los temporizadores'
    );

    const pct = Math.round(estado.volume * 100);
    dom.volumeSlider.value = String(pct);
    dom.volumeValue.textContent = estado.muted ? '0%' : pct + '%';

    dom.btnMuteToggle.setAttribute('aria-pressed', estado.muted ? 'true' : 'false');
    dom.btnMuteToggle.setAttribute('aria-label', estado.muted ? 'Activar sonidos' : 'Silenciar sonidos');
    dom.btnMuteToggle.replaceChildren(crearSvgIcono(estado.muted || pct === 0 ? 'mute-on' : 'mute-off'));

    if (dom.btnIntensity) {
      const nombresNivel = { 1: 'Normal 1x', 2: 'Alta 2x', 3: 'Máxima 3x' };
      dom.btnIntensity.textContent = estado.intensity + 'x';
      dom.btnIntensity.dataset.level = String(estado.intensity);
      dom.btnIntensity.setAttribute('aria-label', 'Intensidad de sonido: ' + (nombresNivel[estado.intensity] || 'Alta 2x'));
    }

    dom.btnWakeLock.setAttribute('aria-pressed', estado.keepAwake ? 'true' : 'false');
    dom.wakeLockLabel.textContent = estado.keepAwake ? 'Pantalla activa' : 'Bloqueo normal';

    dom.btnLockScreen.setAttribute('aria-pressed', estado.locked ? 'true' : 'false');
    if (dom.btnMobilePreview) {
      dom.btnMobilePreview.setAttribute('aria-pressed', estado.mobilePreview ? 'true' : 'false');
    }
  }

  function construirTile(timer) {
    const article = document.createElement('article');
    article.className = 'tile';
    article.dataset.id = timer.id;
    article.dataset.color = timer.color;
    article.dataset.phase = timer.phase;
    article.dataset.status = timer.status;

    const head = document.createElement('header');
    head.className = 'tile__head';

    const who = document.createElement('div');
    who.className = 'tile__who';

    const roundEl = document.createElement('span');
    roundEl.className = 'tile__round-num measured';

    const soundEl = document.createElement('span');
    soundEl.className = 'tile__sound';
    soundEl.textContent = Presets.getSoundLabel(timer.sound);

    who.appendChild(roundEl);
    who.appendChild(soundEl);

    const nameEl = document.createElement('h2');
    nameEl.className = 'tile__name';
    nameEl.textContent = timer.name;

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'tile__btn tile__btn--edit';
    editBtn.dataset.action = 'edit';
    editBtn.setAttribute('aria-label', 'Editar ' + timer.name);
    editBtn.appendChild(crearSvgIcono('edit', 13));

    head.appendChild(who);
    head.appendChild(nameEl);
    head.appendChild(editBtn);

    const middle = document.createElement('div');
    middle.className = 'tile__middle';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'tile__btn tile__btn--phase tile__btn--prev';
    prevBtn.dataset.action = 'prev';
    prevBtn.setAttribute('aria-label', 'Fase anterior de ' + timer.name);
    prevBtn.appendChild(crearSvgIcono('prev', 16));

    const faceBtn = document.createElement('button');
    faceBtn.type = 'button';
    faceBtn.className = 'tile__face';
    faceBtn.dataset.action = 'toggle';
    faceBtn.setAttribute('aria-label', 'Iniciar o pausar ' + timer.name);

    const timeEl = document.createElement('span');
    timeEl.className = 'tile__time';

    faceBtn.appendChild(timeEl);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'tile__btn tile__btn--phase tile__btn--next';
    nextBtn.dataset.action = 'next';
    nextBtn.setAttribute('aria-label', 'Siguiente fase de ' + timer.name);
    nextBtn.appendChild(crearSvgIcono('next', 16));

    if (timer.mode === 'interval') {
      middle.appendChild(prevBtn);
    }
    middle.appendChild(faceBtn);
    if (timer.mode === 'interval') {
      middle.appendChild(nextBtn);
    }

    const foot = document.createElement('footer');
    foot.className = 'tile__foot';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'tile__btn tile__btn--reset';
    resetBtn.dataset.action = 'reset';
    resetBtn.setAttribute('aria-label', 'Reiniciar ' + timer.name);
    resetBtn.appendChild(crearSvgIcono('reset', 15));

    const phaseEl = document.createElement('span');
    phaseEl.className = 'tile__phase-big';

    const fabBtn = document.createElement('button');
    fabBtn.type = 'button';
    fabBtn.className = 'tile__fab';
    fabBtn.dataset.action = 'toggle';

    foot.appendChild(resetBtn);
    foot.appendChild(phaseEl);
    foot.appendChild(fabBtn);

    const progress = document.createElement('div');
    progress.className = 'tile__progress';
    progress.setAttribute('aria-hidden', 'true');
    const progressBar = document.createElement('div');
    progressBar.className = 'tile__progress-bar';
    progress.appendChild(progressBar);

    article.appendChild(head);
    article.appendChild(middle);
    article.appendChild(foot);
    article.appendChild(progress);

    nodosBloque.set(timer.id, {
      article,
      nameEl,
      soundEl,
      roundEl,
      timeEl,
      phaseEl,
      fabBtn,
      editBtn,
      faceBtn,
      prevBtn,
      resetBtn,
      nextBtn,
      progressBar,
      lastRunning: null,
    });

    sincronizarTile(timer);
    return article;
  }

  function sincronizarTile(timer) {
    const ref = nodosBloque.get(timer.id);
    if (!ref) return;

    ref.article.dataset.color = timer.color;
    ref.article.dataset.phase = timer.phase;
    ref.article.dataset.status = timer.status;

    ref.nameEl.textContent = timer.name;
    ref.soundEl.textContent = Presets.getSoundLabel(timer.sound);

    const rondaCompacta = Engine.getRoundCompact(timer);
    ref.roundEl.textContent = rondaCompacta || 'Cuenta atrás';
    ref.roundEl.hidden = false;

    ref.timeEl.textContent = Engine.formatTime(timer.remainingMs);
    ref.phaseEl.textContent = Engine.getPhaseLabel(timer);

    const corriendo = timer.status === 'running';
    if (ref.lastRunning !== corriendo) {
      ref.lastRunning = corriendo;
      ref.fabBtn.replaceChildren(crearSvgIcono(corriendo ? 'pause' : 'play', 18));
    }
    ref.fabBtn.setAttribute('aria-label', (corriendo ? 'Pausar ' : 'Iniciar ') + timer.name);
    ref.editBtn.setAttribute('aria-label', 'Editar ' + timer.name);
    ref.faceBtn.setAttribute('aria-label', (corriendo ? 'Pausar ' : 'Iniciar ') + timer.name);
    ref.prevBtn.setAttribute('aria-label', 'Fase anterior de ' + timer.name);
    ref.resetBtn.setAttribute('aria-label', 'Reiniciar ' + timer.name);
    ref.nextBtn.setAttribute('aria-label', 'Siguiente fase de ' + timer.name);

    ref.progressBar.style.setProperty('--progress', Engine.getProgress(timer).toFixed(4));
  }

  function renderGrid() {
    dom.grid.dataset.count = String(estado.timers.length);
    nodosBloque.clear();
    const fragment = document.createDocumentFragment();
    estado.timers.forEach((timer) => {
      fragment.appendChild(construirTile(timer));
    });
    dom.grid.replaceChildren(fragment);
    actualizarBarraSuperior();
  }

  function asegurarBucle() {
    const hayCorriendo = estado.timers.some((t) => t.status === 'running');
    gestionarWakeLock();

    if (!hayCorriendo) {
      if (estado.rafId !== null) {
        cancelAnimationFrame(estado.rafId);
        estado.rafId = null;
      }
      if (estado.bgIntervalId !== null) {
        clearInterval(estado.bgIntervalId);
        estado.bgIntervalId = null;
      }
      return;
    }

    if (estado.rafId === null) {
      const paso = () => {
        actualizarRelojes();
        if (estado.timers.some((t) => t.status === 'running')) {
          estado.rafId = requestAnimationFrame(paso);
        } else {
          estado.rafId = null;
        }
      };
      estado.rafId = requestAnimationFrame(paso);
    }

    if (estado.bgIntervalId === null) {
      estado.bgIntervalId = setInterval(() => {
        actualizarRelojes();
      }, 250);
    }
  }

  function actualizarRelojes() {
    const ahora = Date.now();
    let cambioEstado = false;

    estado.timers.forEach((timer) => {
      if (timer.status !== 'running') return;
      const estadoPrevio = timer.status;
      const fasePrevia = timer.phase;
      const rondaPrevia = timer.currentRound;

      const eventos = Engine.tickTimer(timer, ahora);
      if (eventos.length > 0) {
        dispararEventosAudio(timer, eventos);
      }

      if (timer.status !== estadoPrevio || timer.phase !== fasePrevia || timer.currentRound !== rondaPrevia) {
        cambioEstado = true;
      }
      sincronizarTile(timer);
    });

    if (cambioEstado) {
      actualizarBarraSuperior();
      guardarEstado();
      asegurarBucle();
    }
  }

  function ocultarUndo() {
    if (estado.undoTimeoutId) {
      clearTimeout(estado.undoTimeoutId);
      estado.undoTimeoutId = null;
    }
    estado.undoFn = null;
    dom.undoBar.hidden = true;
  }

  function mostrarUndo(mensaje, restaurarFn) {
    ocultarUndo();
    estado.undoFn = restaurarFn;
    dom.undoMessage.textContent = mensaje;
    dom.undoBar.hidden = false;
    estado.undoTimeoutId = setTimeout(ocultarUndo, 6000);
  }

  function alternarUno(id) {
    if (esEspejoTv || estado.locked) return;
    const timer = estado.timers.find((t) => t.id === id);
    if (!timer) return;
    const ahora = Date.now();
    if (timer.status === 'running') {
      Engine.pauseTimer(timer, ahora);
    } else {
      const eventos = Engine.startTimer(timer, ahora);
      dispararEventosAudio(timer, eventos);
    }
    sincronizarTile(timer);
    actualizarBarraSuperior();
    guardarEstado();
    asegurarBucle();
  }

  function reiniciarUno(id) {
    if (esEspejoTv || estado.locked) return;
    const timer = estado.timers.find((t) => t.id === id);
    if (!timer) return;
    Engine.resetTimer(timer);
    sincronizarTile(timer);
    actualizarBarraSuperior();
    guardarEstado();
    asegurarBucle();
  }

  function retrocederFaseUno(id) {
    if (esEspejoTv || estado.locked) return;
    const timer = estado.timers.find((t) => t.id === id);
    if (!timer) return;
    Engine.prevPhase(timer, Date.now());
    sincronizarTile(timer);
    actualizarBarraSuperior();
    guardarEstado();
    asegurarBucle();
  }

  function saltarFaseUno(id) {
    if (esEspejoTv || estado.locked) return;
    const timer = estado.timers.find((t) => t.id === id);
    if (!timer) return;
    const eventos = Engine.skipPhase(timer, Date.now());
    dispararEventosAudio(timer, eventos);
    sincronizarTile(timer);
    actualizarBarraSuperior();
    guardarEstado();
    asegurarBucle();
  }

  function ajustarCantidad(delta) {
    const nuevoTotal = Math.max(1, Math.min(8, estado.timers.length + delta));
    if (nuevoTotal === estado.timers.length) return;

    if (delta > 0) {
      const nuevo = Presets.createTimer(estado.timers.length, estado.timers);
      estado.timers.push(nuevo);
    } else {
      const copiaPrevia = clonarTemporizadores();
      const eliminado = estado.timers.pop();
      mostrarUndo('Se quitó a ' + eliminado.name, () => {
        estado.timers = copiaPrevia;
        renderGrid();
        guardarEstado();
        asegurarBucle();
      });
    }
    renderGrid();
    guardarEstado();
    asegurarBucle();
  }

  function alternarTodos() {
    if (esEspejoTv || estado.locked) return;
    const ahora = Date.now();
    const hayCorriendo = estado.timers.some((t) => t.status === 'running');
    if (hayCorriendo) {
      estado.timers.forEach((t) => {
        if (t.status === 'running') {
          Engine.pauseTimer(t, ahora);
        }
      });
    } else {
      estado.timers.forEach((t) => {
        if (t.status !== 'running') {
          const evs = Engine.startTimer(t, ahora);
          if (evs.length > 0) {
            dispararEventosAudio(t, evs);
          }
        }
      });
    }
    estado.timers.forEach(sincronizarTile);
    actualizarBarraSuperior();
    guardarEstado();
    asegurarBucle();
  }

  function reiniciarTodos() {
    const copiaPrevia = clonarTemporizadores();
    estado.timers.forEach((t) => Engine.resetTimer(t));
    estado.timers.forEach(sincronizarTile);
    actualizarBarraSuperior();
    guardarEstado();
    asegurarBucle();
    mostrarUndo('Todos los temporizadores reiniciados', () => {
      estado.timers = copiaPrevia;
      renderGrid();
      guardarEstado();
      asegurarBucle();
    });
  }

  /* Bloqueo táctil con pulsación larga (1,2 s) para desbloquear */
  function activarBloqueo() {
    estado.locked = true;
    dom.lockOverlay.hidden = false;
    dom.btnUnlockHold.classList.remove('is-holding');
    actualizarBarraSuperior();
    dom.btnUnlockHold.focus();
  }

  function desactivarBloqueo() {
    cancelarPulsacionDesbloqueo();
    estado.locked = false;
    dom.lockOverlay.hidden = true;
    actualizarBarraSuperior();
    dom.btnLockScreen.focus();
  }

  function iniciarPulsacionDesbloqueo(e) {
    if (e.button !== undefined && e.button !== 0) return;
    cancelarPulsacionDesbloqueo();
    dom.btnUnlockHold.classList.add('is-holding');
    estado.holdTimerId = setTimeout(() => {
      estado.holdTimerId = null;
      Audio.vibrate([60]);
      desactivarBloqueo();
    }, 1200);
  }

  function cancelarPulsacionDesbloqueo() {
    if (estado.holdTimerId) {
      clearTimeout(estado.holdTimerId);
      estado.holdTimerId = null;
    }
    dom.btnUnlockHold.classList.remove('is-holding');
  }

  /* Modo TV y sincronización en vivo por Wi-Fi */
  function activarModoTvLocal() {
    estado.tvMode = true;
    document.body.classList.add('is-tv-mode');
    dom.btnExitTv.hidden = false;
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    gestionarWakeLock();
  }

  function salirModoTvLocal() {
    estado.tvMode = false;
    document.body.classList.remove('is-tv-mode');
    dom.btnExitTv.hidden = true;
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    gestionarWakeLock();
  }

  function abrirDialogoTv() {
    dom.tvCopyHelp.textContent = '';
    dom.tvLanSection.hidden = true;
    dom.tvDialog.showModal();

    if (global.location.protocol === 'http:' || global.location.protocol === 'https:') {
      fetch('./api/info')
        .then((r) => (r.ok ? r.json() : null))
        .then((info) => {
          if (info && Array.isArray(info.urls) && info.urls.length > 0) {
            dom.tvLanUrl.value = info.urls[0];
            dom.tvLanSection.hidden = false;
          }
        })
        .catch(() => {});
    }
  }

  function conectarEspejoTv() {
    document.body.classList.add('is-tv-mode');
    dom.btnExitTv.hidden = true;
    gestionarWakeLock();

    if (typeof global.EventSource !== 'function') return;
    try {
      const es = new global.EventSource('./api/stream');
      estado.sse = es;
      es.onmessage = (evento) => {
        try {
          const datos = JSON.parse(evento.data);
          if (!datos || !Array.isArray(datos.timers)) return;
          const desfase = typeof datos.serverTime === 'number' ? Date.now() - datos.serverTime : 0;
          estado.timers = datos.timers.map((t) => {
            const copia = Object.assign({}, t);
            if (copia.status === 'running' && typeof copia.phaseEndTime === 'number') {
              copia.phaseEndTime += desfase;
            }
            return copia;
          });
          renderGrid();
          asegurarBucle();
        } catch {
          /* Ignorar mensajes malformados */
        }
      };
    } catch {
      /* Ignorar si el navegador no soporta SSE */
    }
  }

  const VoiceStore = global.MultiCronoVoiceStore;

  const grabador = {
    activo: false,
    mediaRecorder: null,
    stream: null,
    chunks: [],
    inicioMs: 0,
    timerId: null,
  };

  function actualizarOpcionesVozUI() {
    if (!dom.voiceOptionsPanel) return;
    dom.voiceOptionsPanel.hidden = !dom.editVoice.checked;

    const workId = dom.editVoiceWorkPreset ? dom.editVoiceWorkPreset.value : 'empieza';
    const restId = dom.editVoiceRestPreset ? dom.editVoiceRestPreset.value : 'descanso';

    if (dom.editVoiceWorkText) dom.editVoiceWorkText.hidden = workId !== 'custom';
    if (dom.editVoiceRestText) dom.editVoiceRestText.hidden = restId !== 'custom';

    if (dom.voicePreviewWork && dom.voicePreviewRest) {
      const simulado = {
        name: dom.editName.value.trim() || 'Persona',
        voiceWorkPreset: workId,
        voiceRestPreset: restId,
        voiceWorkText: dom.editVoiceWorkText ? dom.editVoiceWorkText.value : '',
        voiceRestText: dom.editVoiceRestText ? dom.editVoiceRestText.value : '',
      };
      dom.voicePreviewWork.textContent = 'Dirá: "' + Audio.buildVoiceText(simulado, 'work') + '"';
      dom.voicePreviewRest.textContent = 'Dirá: "' + Audio.buildVoiceText(simulado, 'rest') + '"';
    }
  }

  async function refrescarSelectoresClips(workId, restId) {
    if (!VoiceStore || !dom.editVoiceWorkClip || !dom.editVoiceRestClip) return [];
    const clips = await VoiceStore.listClips();
    const rellenar = (select, seleccionado) => {
      const actual = seleccionado !== undefined ? seleccionado : select.value;
      select.replaceChildren();
      const baseOpt = document.createElement('option');
      baseOpt.value = '';
      baseOpt.textContent = 'Usar mensaje de texto';
      select.appendChild(baseOpt);
      clips.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.name;
        select.appendChild(opt);
      });
      select.value = clips.some((c) => c.id === actual) ? actual : '';
    };
    rellenar(dom.editVoiceWorkClip, workId);
    rellenar(dom.editVoiceRestClip, restId);
    return clips;
  }

  async function renderizarBibliotecaVoz() {
    if (!VoiceStore || !dom.voiceClipsList) return;
    const clips = await VoiceStore.listClips();
    dom.voiceClipsList.replaceChildren();
    dom.voiceClipsEmpty.hidden = clips.length > 0;

    clips.forEach((clip) => {
      const li = document.createElement('li');
      li.className = 'session-item';

      const meta = document.createElement('div');
      meta.className = 'session-item__meta';
      const nombre = document.createElement('span');
      nombre.className = 'session-item__name';
      nombre.textContent = clip.name;
      const desc = document.createElement('span');
      desc.className = 'session-item__desc';
      const segs = Math.max(1, Math.round((clip.durationMs || 0) / 1000));
      desc.textContent = segs + (segs === 1 ? ' segundo' : ' segundos');
      meta.appendChild(nombre);
      meta.appendChild(desc);

      const acciones = document.createElement('div');
      acciones.className = 'session-item__actions';

      const escucharBtn = document.createElement('button');
      escucharBtn.type = 'button';
      escucharBtn.className = 'btn btn--quiet';
      escucharBtn.textContent = 'Escuchar';
      escucharBtn.addEventListener('click', () => {
        Audio.unlock();
        if (estado.muted) {
          estado.muted = false;
          Audio.setMuted(false);
          actualizarBarraSuperior();
        }
        Audio.playVoiceClip(clip.id);
      });

      const borrarBtn = document.createElement('button');
      borrarBtn.type = 'button';
      borrarBtn.className = 'btn btn--quiet btn--danger';
      borrarBtn.textContent = 'Borrar';
      borrarBtn.setAttribute('aria-label', 'Borrar audio ' + clip.name);
      borrarBtn.addEventListener('click', async () => {
        await VoiceStore.deleteClip(clip.id);
        estado.timers.forEach((t) => {
          if (t.voiceWorkClipId === clip.id) t.voiceWorkClipId = '';
          if (t.voiceRestClipId === clip.id) t.voiceRestClipId = '';
        });
        guardarEstado();
        await renderizarBibliotecaVoz();
        await refrescarSelectoresClips();
      });

      acciones.appendChild(escucharBtn);
      acciones.appendChild(borrarBtn);
      li.appendChild(meta);
      li.appendChild(acciones);
      dom.voiceClipsList.appendChild(li);
    });
  }

  function detenerGrabacion() {
    if (grabador.timerId) {
      clearInterval(grabador.timerId);
      grabador.timerId = null;
    }
    if (grabador.mediaRecorder && grabador.mediaRecorder.state !== 'inactive') {
      try {
        grabador.mediaRecorder.stop();
      } catch {
        /* Ignorar */
      }
    }
    if (grabador.stream) {
      grabador.stream.getTracks().forEach((tr) => tr.stop());
      grabador.stream = null;
    }
    grabador.activo = false;
    if (dom.btnRecordClip) {
      dom.btnRecordClip.textContent = 'Grabar con micrófono';
    }
  }

  async function alternarGrabacion() {
    if (grabador.activo) {
      detenerGrabacion();
      return;
    }

    dom.voiceRecordHelp.textContent = '';

    if (!global.navigator || !global.navigator.mediaDevices || typeof global.navigator.mediaDevices.getUserMedia !== 'function') {
      dom.voiceRecordHelp.textContent = 'El navegador bloqueó el micrófono: abre la app por HTTPS (p. ej. Vercel) o localhost.';
      return;
    }
    if (typeof global.MediaRecorder !== 'function') {
      dom.voiceRecordHelp.textContent = 'Este navegador no admite grabación de audio directa.';
      return;
    }

    try {
      const stream = await global.navigator.mediaDevices.getUserMedia({ audio: true });
      const opciones = {};
      if (global.MediaRecorder.isTypeSupported && global.MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        opciones.mimeType = 'audio/webm;codecs=opus';
      } else if (global.MediaRecorder.isTypeSupported && global.MediaRecorder.isTypeSupported('audio/mp4')) {
        opciones.mimeType = 'audio/mp4';
      }

      const mr = new global.MediaRecorder(stream, opciones);
      grabador.stream = stream;
      grabador.mediaRecorder = mr;
      grabador.chunks = [];
      grabador.inicioMs = Date.now();
      grabador.activo = true;

      dom.btnRecordClip.textContent = 'Detener grabación';
      dom.recordTimer.textContent = '00:00';

      grabador.timerId = setInterval(() => {
        const transcurrido = Date.now() - grabador.inicioMs;
        dom.recordTimer.textContent = Engine.formatTime(transcurrido);
        if (transcurrido >= 10000) {
          detenerGrabacion();
        }
      }, 200);

      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          grabador.chunks.push(ev.data);
        }
      };

      mr.onstop = async () => {
        const duracion = Date.now() - grabador.inicioMs;
        const tipo = mr.mimeType || (grabador.chunks[0] && grabador.chunks[0].type) || 'audio/webm';
        const blob = new Blob(grabador.chunks, { type: tipo });
        grabador.chunks = [];
        dom.recordTimer.textContent = '00:00';

        if (blob.size < 250 || duracion < 200) {
          dom.voiceRecordHelp.textContent = 'La grabación fue demasiado corta. Mantén pulsado o habla al menos 1 segundo.';
          return;
        }

        const nombre = dom.clipNameInput.value.trim() || 'Audio ' + new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        try {
          await VoiceStore.saveClip(nombre, blob, duracion);
          dom.clipNameInput.value = '';
          await renderizarBibliotecaVoz();
          await refrescarSelectoresClips();
        } catch {
          dom.voiceRecordHelp.textContent = 'No se pudo guardar el audio en la memoria del dispositivo.';
        }
      };

      mr.start();
    } catch {
      detenerGrabacion();
      dom.voiceRecordHelp.textContent = 'Permiso de micrófono denegado o requiere HTTPS.';
    }
  }

  function poblarOpcionesEditor() {
    dom.editSound.replaceChildren();
    Presets.SOUNDS.forEach((s) => {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = s.name;
      dom.editSound.appendChild(opt);
    });

    if (dom.editVoiceWorkPreset && Array.isArray(Presets.VOICE_WORK_PRESETS)) {
      dom.editVoiceWorkPreset.replaceChildren();
      Presets.VOICE_WORK_PRESETS.forEach((vp) => {
        const opt = document.createElement('option');
        opt.value = vp.id;
        opt.textContent = vp.label;
        dom.editVoiceWorkPreset.appendChild(opt);
      });
    }
    if (dom.editVoiceRestPreset && Array.isArray(Presets.VOICE_REST_PRESETS)) {
      dom.editVoiceRestPreset.replaceChildren();
      Presets.VOICE_REST_PRESETS.forEach((vp) => {
        const opt = document.createElement('option');
        opt.value = vp.id;
        opt.textContent = vp.label;
        dom.editVoiceRestPreset.appendChild(opt);
      });
    }

    dom.intervalPresets.replaceChildren();
    Presets.INTERVAL_PRESETS.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn';
      btn.textContent = p.label;
      btn.addEventListener('click', () => {
        establecerMinSeg(dom.editWorkMin, dom.editWorkSec, p.workSec);
        establecerMinSeg(dom.editRestMin, dom.editRestSec, p.restSec);
        dom.editRounds.value = String(p.rounds);
        dom.editInfinite.checked = false;
        dom.editRounds.disabled = false;
        dom.editTimeHelp.textContent = '';
      });
      dom.intervalPresets.appendChild(btn);
    });

    dom.countdownPresets.replaceChildren();
    Presets.COUNTDOWN_PRESETS.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn';
      btn.textContent = p.label;
      btn.addEventListener('click', () => {
        establecerMinSeg(dom.editCdMin, dom.editCdSec, p.countdownSec);
        dom.editCountdownHelp.textContent = '';
      });
      dom.countdownPresets.appendChild(btn);
    });
  }

  function establecerMinSeg(inputMin, inputSeg, totalSeg) {
    const limpio = Math.max(0, Math.min(5999, Math.round(totalSeg)));
    inputMin.value = String(Math.floor(limpio / 60));
    inputSeg.value = String(limpio % 60);
  }

  function leerMinSeg(inputMin, inputSeg) {
    const m = Math.max(0, Math.min(99, Number.parseInt(inputMin.value || '0', 10) || 0));
    const s = Math.max(0, Math.min(59, Number.parseInt(inputSeg.value || '0', 10) || 0));
    return m * 60 + s;
  }

  function actualizarVisibilidadModo(modo) {
    const esCuentaAtras = modo === 'countdown';
    dom.fieldsInterval.hidden = esCuentaAtras;
    dom.fieldsCountdown.hidden = !esCuentaAtras;
  }

  function abrirEditor(id) {
    if (esEspejoTv || estado.locked) return;
    const timer = estado.timers.find((t) => t.id === id);
    if (!timer) return;
    estado.editingId = id;

    dom.editTitle.textContent = 'Editar: ' + timer.name;
    dom.editName.value = timer.name;
    dom.editName.removeAttribute('aria-invalid');
    dom.editNameHelp.textContent = '';
    dom.editTimeHelp.textContent = '';
    dom.editCountdownHelp.textContent = '';

    const radioColor = dom.editColorPicker.querySelector('input[value="' + timer.color + '"]');
    if (radioColor) radioColor.checked = true;

    const radioModo = dom.editForm.querySelector('input[name="mode"][value="' + timer.mode + '"]');
    if (radioModo) radioModo.checked = true;
    actualizarVisibilidadModo(timer.mode);

    establecerMinSeg(dom.editWorkMin, dom.editWorkSec, timer.workSec);
    establecerMinSeg(dom.editRestMin, dom.editRestSec, timer.restSec);
    dom.editRounds.value = String(timer.rounds);
    dom.editInfinite.checked = Boolean(timer.infiniteRounds);
    dom.editRounds.disabled = Boolean(timer.infiniteRounds);
    dom.editPrep.value = String(timer.prepSec || 0);

    establecerMinSeg(dom.editCdMin, dom.editCdSec, timer.countdownSec);

    dom.editSound.value = timer.sound === 'pulse' ? 'woodblock' : timer.sound;
    const avisoSeg = typeof timer.finalCount === 'number' ? timer.finalCount : (timer.countdownBeeps === false ? 0 : 3);
    dom.editFinalCount.value = String(avisoSeg);
    dom.editVoice.checked = Boolean(timer.voiceEnabled);
    if (dom.editVoiceWorkPreset) {
      dom.editVoiceWorkPreset.value = timer.voiceWorkPreset || 'empieza';
      dom.editVoiceRestPreset.value = timer.voiceRestPreset || 'descanso';
      dom.editVoiceWorkText.value = timer.voiceWorkText || '';
      dom.editVoiceRestText.value = timer.voiceRestText || '';
      actualizarOpcionesVozUI();
      refrescarSelectoresClips(timer.voiceWorkClipId || '', timer.voiceRestClipId || '');
    }

    dom.btnDeleteTimer.disabled = estado.timers.length <= 1;

    dom.editDialog.showModal();
    dom.editName.focus();
  }

  function validarYLeerEditor() {
    const nombre = dom.editName.value.trim();
    if (!nombre) {
      dom.editName.setAttribute('aria-invalid', 'true');
      dom.editNameHelp.textContent = 'Escribe un nombre para identificar este bloque.';
      dom.editName.focus();
      return null;
    }
    dom.editName.removeAttribute('aria-invalid');
    dom.editNameHelp.textContent = '';

    const modo = dom.editForm.querySelector('input[name="mode"]:checked')?.value === 'countdown' ? 'countdown' : 'interval';
    const color = dom.editColorPicker.querySelector('input[name="color"]:checked')?.value || 'cobalt';
    const sound = dom.editSound.value || 'beep';
    const finalCount = Math.max(0, Math.min(10, Number.parseInt(dom.editFinalCount.value || '0', 10) || 0));
    const countdownBeeps = finalCount > 0;
    const voiceEnabled = dom.editVoice.checked;
    const voiceWorkPreset = dom.editVoiceWorkPreset ? dom.editVoiceWorkPreset.value : 'empieza';
    const voiceRestPreset = dom.editVoiceRestPreset ? dom.editVoiceRestPreset.value : 'descanso';
    const voiceWorkText = dom.editVoiceWorkText ? dom.editVoiceWorkText.value.trim().slice(0, 60) : '';
    const voiceRestText = dom.editVoiceRestText ? dom.editVoiceRestText.value.trim().slice(0, 60) : '';
    const voiceWorkClipId = dom.editVoiceWorkClip ? dom.editVoiceWorkClip.value : '';
    const voiceRestClipId = dom.editVoiceRestClip ? dom.editVoiceRestClip.value : '';

    if (modo === 'interval') {
      const workSec = leerMinSeg(dom.editWorkMin, dom.editWorkSec);
      const restSec = leerMinSeg(dom.editRestMin, dom.editRestSec);
      const rounds = Math.max(1, Math.min(99, Number.parseInt(dom.editRounds.value || '1', 10) || 1));
      const infiniteRounds = dom.editInfinite.checked;
      const prepSec = Number.parseInt(dom.editPrep.value || '0', 10) || 0;

      if (workSec <= 0) {
        dom.editTimeHelp.textContent = 'El tiempo de trabajo debe ser de al menos 1 segundo.';
        dom.editWorkSec.focus();
        return null;
      }
      dom.editTimeHelp.textContent = '';
      return { name: nombre, color, mode: modo, workSec, restSec, rounds, infiniteRounds, prepSec, sound, finalCount, countdownBeeps, voiceEnabled, voiceWorkPreset, voiceRestPreset, voiceWorkText, voiceRestText, voiceWorkClipId, voiceRestClipId };
    }

    const countdownSec = leerMinSeg(dom.editCdMin, dom.editCdSec);
    if (countdownSec <= 0) {
      dom.editCountdownHelp.textContent = 'La cuenta atrás debe durar al menos 1 segundo.';
      dom.editCdSec.focus();
      return null;
    }
    dom.editCountdownHelp.textContent = '';
    return { name: nombre, color, mode: modo, countdownSec, sound, finalCount, countdownBeeps, voiceEnabled, voiceWorkPreset, voiceRestPreset, voiceWorkText, voiceRestText, voiceWorkClipId, voiceRestClipId };
  }

  function aplicarCambiosEditor(e) {
    e.preventDefault();
    const timer = estado.timers.find((t) => t.id === estado.editingId);
    if (!timer) return;

    const datos = validarYLeerEditor();
    if (!datos) return;

    const cambioTiempos =
      timer.mode !== datos.mode ||
      (datos.mode === 'interval' &&
        (timer.workSec !== datos.workSec ||
          timer.restSec !== datos.restSec ||
          timer.rounds !== datos.rounds ||
          timer.infiniteRounds !== datos.infiniteRounds ||
          timer.prepSec !== datos.prepSec)) ||
      (datos.mode === 'countdown' && timer.countdownSec !== datos.countdownSec);

    Object.assign(timer, datos);

    if (timer.status === 'idle' || timer.status === 'finished' || cambioTiempos) {
      Engine.resetTimer(timer);
    }

    renderGrid();
    guardarEstado();
    asegurarBucle();
    dom.editDialog.close();
  }

  function aplicarTiemposATodos() {
    const datos = validarYLeerEditor();
    if (!datos) return;

    estado.timers.forEach((t) => {
      t.mode = datos.mode;
      if (datos.mode === 'interval') {
        t.workSec = datos.workSec;
        t.restSec = datos.restSec;
        t.rounds = datos.rounds;
        t.infiniteRounds = datos.infiniteRounds;
        t.prepSec = datos.prepSec;
      } else {
        t.countdownSec = datos.countdownSec;
      }
      t.finalCount = datos.finalCount;
      t.countdownBeeps = datos.countdownBeeps;
      Engine.resetTimer(t);
    });

    const editado = estado.timers.find((t) => t.id === estado.editingId);
    if (editado) {
      editado.name = datos.name;
      editado.color = datos.color;
      editado.sound = datos.sound;
      editado.voiceEnabled = datos.voiceEnabled;
    }

    renderGrid();
    guardarEstado();
    asegurarBucle();
    dom.editDialog.close();
  }

  function renderizarSesiones() {
    dom.savedSessionsList.replaceChildren();
    dom.savedSessionsEmpty.hidden = estado.sessions.length > 0;

    estado.sessions.forEach((sesion) => {
      const li = document.createElement('li');
      li.className = 'session-item';

      const meta = document.createElement('div');
      meta.className = 'session-item__meta';
      const nombre = document.createElement('span');
      nombre.className = 'session-item__name';
      nombre.textContent = sesion.name;
      const desc = document.createElement('span');
      desc.className = 'session-item__desc';
      desc.textContent = sesion.timers.length + (sesion.timers.length === 1 ? ' temporizador' : ' temporizadores');
      meta.appendChild(nombre);
      meta.appendChild(desc);

      const acciones = document.createElement('div');
      acciones.className = 'session-item__actions';

      const cargarBtn = document.createElement('button');
      cargarBtn.type = 'button';
      cargarBtn.className = 'btn btn--quiet';
      cargarBtn.textContent = 'Cargar';
      cargarBtn.addEventListener('click', () => {
        cargarListaTemporizadores(sesion.timers);
        dom.sessionsDialog.close();
      });

      const borrarBtn = document.createElement('button');
      borrarBtn.type = 'button';
      borrarBtn.className = 'btn btn--quiet btn--danger';
      borrarBtn.textContent = 'Borrar';
      borrarBtn.setAttribute('aria-label', 'Borrar sesión ' + sesion.name);
      borrarBtn.addEventListener('click', () => {
        estado.sessions = estado.sessions.filter((s) => s.id !== sesion.id);
        Storage.saveSessions(estado.sessions);
        renderizarSesiones();
      });

      acciones.appendChild(cargarBtn);
      acciones.appendChild(borrarBtn);
      li.appendChild(meta);
      li.appendChild(acciones);
      dom.savedSessionsList.appendChild(li);
    });

    dom.templateSessionsList.replaceChildren();
    Presets.TEMPLATES.forEach((tpl) => {
      const li = document.createElement('li');
      li.className = 'session-item';

      const meta = document.createElement('div');
      meta.className = 'session-item__meta';
      const nombre = document.createElement('span');
      nombre.className = 'session-item__name';
      nombre.textContent = tpl.name;
      const desc = document.createElement('span');
      desc.className = 'session-item__desc';
      desc.textContent = tpl.description;
      meta.appendChild(nombre);
      meta.appendChild(desc);

      const acciones = document.createElement('div');
      acciones.className = 'session-item__actions';
      const usarBtn = document.createElement('button');
      usarBtn.type = 'button';
      usarBtn.className = 'btn btn--quiet';
      usarBtn.textContent = 'Usar';
      usarBtn.addEventListener('click', () => {
        const nuevos = tpl.timers.map((item, idx) => Presets.createTimer(idx, [], item));
        estado.timers = nuevos;
        renderGrid();
        guardarEstado();
        asegurarBucle();
        dom.sessionsDialog.close();
      });
      acciones.appendChild(usarBtn);

      li.appendChild(meta);
      li.appendChild(acciones);
      dom.templateSessionsList.appendChild(li);
    });
  }

  function cargarListaTemporizadores(plantillaTimers) {
    estado.timers = plantillaTimers.slice(0, 8).map((item, idx) => {
      const limpio = Storage.normalizeTimer(item, idx, Presets);
      return Engine.resetTimer(limpio);
    });
    renderGrid();
    guardarEstado();
    asegurarBucle();
  }

  /* Evita cerrar un diálogo cuando el usuario empieza a seleccionar texto dentro y suelta fuera */
  function enlazarCierrePorFondo(dialog) {
    let inicioEnFondo = false;
    dialog.addEventListener('pointerdown', (e) => {
      inicioEnFondo = e.target === dialog;
    });
    dialog.addEventListener('click', (e) => {
      if (inicioEnFondo && e.target === dialog) {
        dialog.close();
      }
      inicioEnFondo = false;
    });
  }

  function enlazarEventos() {
    const alPrimerGesto = () => {
      Audio.unlock();
      gestionarWakeLock();
      document.removeEventListener('pointerdown', alPrimerGesto);
      document.removeEventListener('keydown', alPrimerGesto);
    };
    document.addEventListener('pointerdown', alPrimerGesto, { passive: true });
    document.addEventListener('keydown', alPrimerGesto);

    dom.btnCountDec.addEventListener('click', () => ajustarCantidad(-1));
    dom.btnCountInc.addEventListener('click', () => ajustarCantidad(1));
    dom.btnMasterToggle.addEventListener('click', alternarTodos);
    dom.btnMasterReset.addEventListener('click', reiniciarTodos);
    dom.btnLockScreen.addEventListener('click', activarBloqueo);
    if (dom.btnMobilePreview) {
      dom.btnMobilePreview.addEventListener('click', () => {
        estado.mobilePreview = !estado.mobilePreview;
        document.body.classList.toggle('is-mobile-preview', estado.mobilePreview);
        actualizarBarraSuperior();
      });
    }
    dom.btnTv.addEventListener('click', abrirDialogoTv);
    dom.btnExitTv.addEventListener('click', salirModoTvLocal);

    /* Volumen y silencio */
    dom.volumeSlider.addEventListener('input', () => {
      const v = Math.max(0, Math.min(100, Number(dom.volumeSlider.value) || 0)) / 100;
      estado.volume = v;
      if (v > 0 && estado.muted) {
        estado.muted = false;
        Audio.setMuted(false);
      }
      Audio.setVolume(v);
      actualizarBarraSuperior();
      guardarEstado();
    });

    dom.btnMuteToggle.addEventListener('click', () => {
      estado.muted = !estado.muted;
      Audio.setMuted(estado.muted);
      actualizarBarraSuperior();
      guardarEstado();
    });

    if (dom.btnIntensity) {
      dom.btnIntensity.addEventListener('click', () => {
        Audio.unlock();
        estado.intensity = estado.intensity >= 3 ? 1 : estado.intensity + 1;
        Audio.setIntensity(estado.intensity);
        actualizarBarraSuperior();
        guardarEstado();
        if (!estado.muted) {
          Audio.playEvent('beep', 'work');
        }
      });
    }

    /* Pantalla siempre encendida */
    dom.btnWakeLock.addEventListener('click', () => {
      estado.keepAwake = !estado.keepAwake;
      actualizarBarraSuperior();
      gestionarWakeLock();
      guardarEstado();
    });

    /* Flecha para ocultar y mostrar los ajustes superiores */
    if (dom.btnToggleChrome) {
      dom.btnToggleChrome.addEventListener('click', () => {
        estado.chromeHidden = !estado.chromeHidden;
        document.body.classList.toggle('is-chrome-hidden', estado.chromeHidden);
        dom.btnToggleChrome.setAttribute('aria-expanded', estado.chromeHidden ? 'false' : 'true');
        dom.btnToggleChrome.setAttribute(
          'aria-label',
          estado.chromeHidden ? 'Mostrar barra de ajustes' : 'Ocultar barra de ajustes'
        );
      });
    }

    /* Desbloqueo por pulsación larga */
    dom.btnUnlockHold.addEventListener('pointerdown', iniciarPulsacionDesbloqueo);
    dom.btnUnlockHold.addEventListener('pointerup', cancelarPulsacionDesbloqueo);
    dom.btnUnlockHold.addEventListener('pointerleave', cancelarPulsacionDesbloqueo);
    dom.btnUnlockHold.addEventListener('pointercancel', cancelarPulsacionDesbloqueo);
    dom.btnUnlockHold.addEventListener('contextmenu', (e) => e.preventDefault());

    dom.btnUndo.addEventListener('click', () => {
      if (typeof estado.undoFn === 'function') {
        const fn = estado.undoFn;
        ocultarUndo();
        fn();
      }
    });

    /* Delegación de acciones en los bloques */
    dom.grid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const tile = btn.closest('.tile');
      if (!tile || !tile.dataset.id) return;

      const id = tile.dataset.id;
      const accion = btn.dataset.action;

      if (accion === 'toggle') alternarUno(id);
      else if (accion === 'prev') retrocederFaseUno(id);
      else if (accion === 'reset') reiniciarUno(id);
      else if (accion === 'next') saltarFaseUno(id);
      else if (accion === 'edit') abrirEditor(id);
    });

    /* Editor */
    dom.btnCloseEdit.addEventListener('click', () => dom.editDialog.close());
    enlazarCierrePorFondo(dom.editDialog);

    dom.editForm.addEventListener('change', (e) => {
      if (e.target.name === 'mode') {
        actualizarVisibilidadModo(e.target.value);
      } else if (e.target === dom.editInfinite) {
        dom.editRounds.disabled = dom.editInfinite.checked;
      } else if (e.target === dom.editSound) {
        Audio.unlock();
        if (!estado.muted) {
          Audio.playEvent(dom.editSound.value, 'work');
        }
      } else if (e.target === dom.editVoice || e.target === dom.editVoiceWorkPreset || e.target === dom.editVoiceRestPreset) {
        actualizarOpcionesVozUI();
      }
    });

    dom.editForm.addEventListener('click', (e) => {
      const adjustBtn = e.target.closest('[data-adjust]');
      if (!adjustBtn) return;
      const campo = adjustBtn.dataset.adjust;
      const delta = Number.parseInt(adjustBtn.dataset.delta || '0', 10);

      if (campo === 'work') {
        const actual = leerMinSeg(dom.editWorkMin, dom.editWorkSec);
        establecerMinSeg(dom.editWorkMin, dom.editWorkSec, Math.max(5, actual + delta));
      } else if (campo === 'rest') {
        const actual = leerMinSeg(dom.editRestMin, dom.editRestSec);
        establecerMinSeg(dom.editRestMin, dom.editRestSec, Math.max(0, actual + delta));
      } else if (campo === 'countdown') {
        const actual = leerMinSeg(dom.editCdMin, dom.editCdSec);
        establecerMinSeg(dom.editCdMin, dom.editCdSec, Math.max(5, actual + delta));
      } else if (campo === 'rounds') {
        const actual = Number.parseInt(dom.editRounds.value || '1', 10) || 1;
        dom.editRounds.value = String(Math.max(1, Math.min(99, actual + delta)));
        dom.editInfinite.checked = false;
        dom.editRounds.disabled = false;
      } else if (campo === 'finalCount') {
        const actual = Number.parseInt(dom.editFinalCount.value || '0', 10) || 0;
        dom.editFinalCount.value = String(Math.max(0, Math.min(10, actual + delta)));
      }
    });

    dom.btnTestSound.addEventListener('click', () => {
      Audio.unlock();
      if (estado.muted) {
        estado.muted = false;
        Audio.setMuted(false);
        actualizarBarraSuperior();
      }
      Audio.playEvent(dom.editSound.value, 'work');
    });

    const probarFaseVoz = (fase) => {
      Audio.unlock();
      if (estado.muted) {
        estado.muted = false;
        Audio.setMuted(false);
        actualizarBarraSuperior();
      }
      const pruebaTimer = {
        name: dom.editName.value.trim() || 'Persona',
        voiceEnabled: true,
        voiceWorkPreset: dom.editVoiceWorkPreset ? dom.editVoiceWorkPreset.value : 'empieza',
        voiceRestPreset: dom.editVoiceRestPreset ? dom.editVoiceRestPreset.value : 'descanso',
        voiceWorkText: dom.editVoiceWorkText ? dom.editVoiceWorkText.value : '',
        voiceRestText: dom.editVoiceRestText ? dom.editVoiceRestText.value : '',
        voiceWorkClipId: dom.editVoiceWorkClip ? dom.editVoiceWorkClip.value : '',
        voiceRestClipId: dom.editVoiceRestClip ? dom.editVoiceRestClip.value : '',
      };
      const clipId = fase === 'rest' ? pruebaTimer.voiceRestClipId : pruebaTimer.voiceWorkClipId;
      if (clipId) {
        Audio.playVoiceClip(clipId);
      } else {
        Audio.speak(Audio.buildVoiceText(pruebaTimer, fase), true);
      }
    };

    dom.btnTestVoice.addEventListener('click', () => probarFaseVoz('work'));
    if (dom.btnTestVoiceWork) dom.btnTestVoiceWork.addEventListener('click', () => probarFaseVoz('work'));
    if (dom.btnTestVoiceRest) dom.btnTestVoiceRest.addEventListener('click', () => probarFaseVoz('rest'));

    dom.editName.addEventListener('input', actualizarOpcionesVozUI);
    if (dom.editVoiceWorkText) dom.editVoiceWorkText.addEventListener('input', actualizarOpcionesVozUI);
    if (dom.editVoiceRestText) dom.editVoiceRestText.addEventListener('input', actualizarOpcionesVozUI);

    if (dom.btnOpenVoiceLib) {
      dom.btnOpenVoiceLib.addEventListener('click', async () => {
        dom.voiceRecordHelp.textContent = '';
        dom.recordTimer.textContent = '00:00';
        await renderizarBibliotecaVoz();
        dom.voiceDialog.showModal();
      });
    }
    if (dom.btnCloseVoice) {
      dom.btnCloseVoice.addEventListener('click', () => {
        detenerGrabacion();
        dom.voiceDialog.close();
      });
      enlazarCierrePorFondo(dom.voiceDialog);
      dom.voiceDialog.addEventListener('close', detenerGrabacion);
    }
    if (dom.btnRecordClip) {
      dom.btnRecordClip.addEventListener('click', alternarGrabacion);
    }

    dom.btnApplyAll.addEventListener('click', aplicarTiemposATodos);

    dom.btnDeleteTimer.addEventListener('click', () => {
      if (estado.timers.length <= 1) return;
      const copiaPrevia = clonarTemporizadores();
      const idx = estado.timers.findIndex((t) => t.id === estado.editingId);
      if (idx === -1) return;
      const [eliminado] = estado.timers.splice(idx, 1);
      dom.editDialog.close();
      renderGrid();
      guardarEstado();
      asegurarBucle();
      mostrarUndo('Se quitó a ' + eliminado.name, () => {
        estado.timers = copiaPrevia;
        renderGrid();
        guardarEstado();
        asegurarBucle();
      });
    });

    dom.editForm.addEventListener('submit', aplicarCambiosEditor);

    /* Sesiones */
    dom.btnSessions.addEventListener('click', () => {
      dom.sessionNameInput.removeAttribute('aria-invalid');
      dom.sessionHelp.textContent = '';
      renderizarSesiones();
      dom.sessionsDialog.showModal();
    });

    dom.btnCloseSessions.addEventListener('click', () => dom.sessionsDialog.close());
    enlazarCierrePorFondo(dom.sessionsDialog);

    dom.saveSessionForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nombre = dom.sessionNameInput.value.trim();
      if (!nombre) {
        dom.sessionNameInput.setAttribute('aria-invalid', 'true');
        dom.sessionHelp.textContent = 'Escribe un nombre para guardar esta sesión.';
        dom.sessionNameInput.focus();
        return;
      }
      dom.sessionNameInput.removeAttribute('aria-invalid');
      dom.sessionHelp.textContent = '';

      const nuevaSesion = {
        id: 'ses-' + Date.now().toString(36),
        name: nombre.slice(0, 32),
        timers: estado.timers.map((t) => ({
          name: t.name,
          color: t.color,
          sound: t.sound,
          mode: t.mode,
          prepSec: t.prepSec,
          workSec: t.workSec,
          restSec: t.restSec,
          rounds: t.rounds,
          infiniteRounds: t.infiniteRounds,
          countdownSec: t.countdownSec,
          countdownBeeps: t.countdownBeeps,
          finalCount: t.finalCount,
          voiceEnabled: t.voiceEnabled,
        })),
      };

      estado.sessions.unshift(nuevaSesion);
      Storage.saveSessions(estado.sessions);
      dom.sessionNameInput.value = '';
      renderizarSesiones();
    });

    /* Diálogo TV */
    dom.btnCloseTv.addEventListener('click', () => dom.tvDialog.close());
    enlazarCierrePorFondo(dom.tvDialog);
    dom.btnEnterTv.addEventListener('click', () => {
      dom.tvDialog.close();
      activarModoTvLocal();
    });
    dom.btnCopyTvUrl.addEventListener('click', () => {
      const url = dom.tvLanUrl.value;
      if (!url) return;
      if (global.navigator.clipboard && global.navigator.clipboard.writeText) {
        global.navigator.clipboard
          .writeText(url)
          .then(() => {
            dom.tvCopyHelp.textContent = 'Enlace copiado.';
          })
          .catch(() => {
            dom.tvLanUrl.select();
          });
      } else {
        dom.tvLanUrl.select();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.code !== 'Space') return;
      if (esEspejoTv || estado.locked || dom.editDialog.open || dom.sessionsDialog.open || dom.tvDialog.open) return;
      const tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      e.preventDefault();
      alternarTodos();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        actualizarRelojes();
        gestionarWakeLock();
      }
    });
  }

  function registrarServiceWorker() {
    if (!('serviceWorker' in global.navigator)) return;
    if (global.location.protocol !== 'http:' && global.location.protocol !== 'https:') return;
    global.navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  function iniciar() {
    poblarOpcionesEditor();
    const guardado = Storage.loadState(Presets);
    const nUrl = Storage.getCountFromUrl();

    if (guardado) {
      estado.timers = guardado.timers;
      estado.muted = guardado.muted;
      estado.volume = guardado.volume;
      estado.intensity = guardado.intensity || 2;
      estado.keepAwake = guardado.keepAwake;
    } else {
      estado.timers = Presets.createInitialTimers(nUrl || 4);
      estado.muted = false;
      estado.volume = 0.85;
      estado.intensity = 2;
      estado.keepAwake = true;
    }

    estado.sessions = Storage.loadSessions();
    Audio.setVolume(estado.volume);
    Audio.setIntensity(estado.intensity);
    Audio.setMuted(estado.muted);

    renderGrid();
    enlazarEventos();
    registrarServiceWorker();

    if (estado.mobilePreview) {
      document.body.classList.add('is-mobile-preview');
      actualizarBarraSuperior();
    }

    if (esEspejoTv) {
      conectarEspejoTv();
    } else {
      guardarEstado();
      gestionarWakeLock();
    }
  }

  iniciar();
})(window);
