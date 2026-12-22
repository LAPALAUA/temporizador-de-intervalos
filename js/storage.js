/* Persistencia segura en localStorage y sincronización de ?n= en la barra de direcciones */
(function (global) {
  'use strict';

  const CLAVE_ESTADO = 'multicrono_v1_state';
  const CLAVE_SESIONES = 'multicrono_v1_sessions';

  function limitarEntero(valor, min, max, defecto) {
    const n = Number.parseInt(valor, 10);
    if (Number.isNaN(n)) return defecto;
    return Math.max(min, Math.min(max, n));
  }

  function normalizarTemporizador(raw, indice, presets) {
    const coloresValidos = new Set(presets.COLORS.map((c) => c.id));
    const sonidosValidos = new Set(presets.SOUNDS.map((s) => s.id));
    const modo = raw && raw.mode === 'countdown' ? 'countdown' : 'interval';
    const prepSec = limitarEntero(raw?.prepSec, 0, 60, 0);
    const workSec = limitarEntero(raw?.workSec, 1, 5999, 40);
    const restSec = limitarEntero(raw?.restSec, 0, 5999, 20);
    const rounds = limitarEntero(raw?.rounds, 1, 99, 6);
    const countdownSec = limitarEntero(raw?.countdownSec, 1, 5999, 60);

    const nombreLimpio = typeof raw?.name === 'string' && raw.name.trim()
      ? raw.name.trim().slice(0, 24)
      : 'Persona ' + (indice + 1);

    const color = coloresValidos.has(raw?.color)
      ? raw.color
      : presets.COLORS[indice % presets.COLORS.length].id;

    const soundIdRaw = raw?.sound === 'pulse' ? 'woodblock' : raw?.sound;
    const sound = sonidosValidos.has(soundIdRaw)
      ? soundIdRaw
      : presets.SOUNDS[indice % presets.SOUNDS.length].id;

    const finalCount = typeof raw?.finalCount === 'number'
      ? limitarEntero(raw.finalCount, 0, 10, 3)
      : (raw?.countdownBeeps === false ? 0 : 3);

    const base = {
      id: typeof raw?.id === 'string' && raw.id ? raw.id : 't-' + indice + '-' + Date.now().toString(36),
      name: nombreLimpio,
      color,
      sound,
      mode: modo,
      prepSec,
      workSec,
      restSec,
      rounds,
      infiniteRounds: Boolean(raw?.infiniteRounds),
      countdownSec,
      countdownBeeps: finalCount > 0,
      finalCount,
      voiceEnabled: Boolean(raw?.voiceEnabled),
      voiceStyle: ['energetic', 'coach', 'direct', 'custom'].includes(raw?.voiceStyle) ? raw.voiceStyle : 'direct',
      voiceWorkPreset: typeof raw?.voiceWorkPreset === 'string' ? raw.voiceWorkPreset : (raw?.voiceStyle === 'energetic' ? 'atope' : raw?.voiceStyle === 'coach' ? 'arranca' : raw?.voiceStyle === 'custom' ? 'custom' : 'empieza'),
      voiceRestPreset: typeof raw?.voiceRestPreset === 'string' ? raw.voiceRestPreset : (raw?.voiceStyle === 'energetic' ? 'descansa' : raw?.voiceStyle === 'coach' ? 'para' : raw?.voiceStyle === 'custom' ? 'custom' : 'descanso'),
      voiceWorkText: typeof raw?.voiceWorkText === 'string' ? raw.voiceWorkText.slice(0, 60) : '',
      voiceRestText: typeof raw?.voiceRestText === 'string' ? raw.voiceRestText.slice(0, 60) : '',
      voiceWorkClipId: typeof raw?.voiceWorkClipId === 'string' ? raw.voiceWorkClipId : '',
      voiceRestClipId: typeof raw?.voiceRestClipId === 'string' ? raw.voiceRestClipId : '',
      status: 'idle',
      phase: modo === 'countdown' ? 'countdown' : (prepSec > 0 ? 'prep' : 'work'),
      currentRound: limitarEntero(raw?.currentRound, 1, 999, 1),
      remainingMs: 0,
      phaseDurationMs: 0,
      phaseEndTime: null,
      lastCountdownSec: null,
    };

    const defectoMs = (modo === 'countdown' ? countdownSec : (prepSec > 0 ? prepSec : workSec)) * 1000;
    const savedDuration = Number(raw?.phaseDurationMs);
    const savedRemaining = Number(raw?.remainingMs);

    if (
      (raw?.status === 'paused' || raw?.status === 'running' || raw?.status === 'finished') &&
      Number.isFinite(savedDuration) && savedDuration > 0 &&
      Number.isFinite(savedRemaining) && savedRemaining >= 0
    ) {
      base.phase = ['prep', 'work', 'rest', 'countdown', 'done'].includes(raw.phase) ? raw.phase : base.phase;
      base.phaseDurationMs = savedDuration;
      base.remainingMs = raw.status === 'running' && Number.isFinite(raw.phaseEndTime)
        ? Math.max(0, raw.phaseEndTime - Date.now())
        : savedRemaining;
      /* Al recargar la página dejamos los relojes en pausa controlada para no perder el punto */
      base.status = raw.status === 'finished' ? 'finished' : (base.remainingMs > 0 ? 'paused' : 'idle');
      if (base.status === 'idle') {
        base.remainingMs = defectoMs;
        base.phaseDurationMs = defectoMs;
      }
    } else {
      base.remainingMs = defectoMs;
      base.phaseDurationMs = defectoMs;
    }

    return base;
  }

  function loadState(presets) {
    try {
      const texto = global.localStorage.getItem(CLAVE_ESTADO);
      if (!texto) return null;
      const datos = JSON.parse(texto);
      if (!datos || !Array.isArray(datos.timers) || datos.timers.length === 0) return null;
      const timers = datos.timers.slice(0, 8).map((t, idx) => normalizarTemporizador(t, idx, presets));
      const volRaw = Number(datos.volume);
      const volume = Number.isFinite(volRaw) ? Math.max(0, Math.min(1, volRaw)) : 0.85;
      const intRaw = Number.parseInt(datos.intensity, 10);
      const intensity = [1, 2, 3].includes(intRaw) ? intRaw : 2;
      const keepAwake = datos.keepAwake !== false;
      return {
        timers,
        muted: Boolean(datos.muted),
        volume,
        intensity,
        keepAwake,
      };
    } catch {
      return null;
    }
  }

  function saveState(state) {
    try {
      const payload = {
        muted: Boolean(state.muted),
        volume: typeof state.volume === 'number' ? Math.max(0, Math.min(1, state.volume)) : 0.85,
        intensity: [1, 2, 3].includes(state.intensity) ? state.intensity : 2,
        keepAwake: state.keepAwake !== false,
        timers: state.timers,
      };
      global.localStorage.setItem(CLAVE_ESTADO, JSON.stringify(payload));
    } catch {
      /* Ignorar cuota llena o navegación privada estricta */
    }
  }

  function loadSessions() {
    try {
      const texto = global.localStorage.getItem(CLAVE_SESIONES);
      if (!texto) return [];
      const lista = JSON.parse(texto);
      return Array.isArray(lista) ? lista : [];
    } catch {
      return [];
    }
  }

  function saveSessions(sessions) {
    try {
      global.localStorage.setItem(CLAVE_SESIONES, JSON.stringify(sessions));
    } catch {
      /* Ignorar errores de almacenamiento */
    }
  }

  function getCountFromUrl() {
    try {
      const params = new URLSearchParams(global.location.search);
      const raw = Number.parseInt(params.get('n') || '', 10);
      if (raw >= 1 && raw <= 8) return raw;
    } catch {
      /* Ignorar */
    }
    return null;
  }

  function syncCountToUrl(count) {
    try {
      if (global.location.protocol !== 'http:' && global.location.protocol !== 'https:') return;
      const url = new URL(global.location.href);
      url.searchParams.set('n', String(count));
      global.history.replaceState(null, '', url.toString());
    } catch {
      /* Ignorar en entornos restringidos */
    }
  }

  global.MultiCronoStorage = {
    loadState,
    saveState,
    loadSessions,
    saveSessions,
    getCountFromUrl,
    syncCountToUrl,
    normalizeTimer: normalizarTemporizador,
  };
})(window);
