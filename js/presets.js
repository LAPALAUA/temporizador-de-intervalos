/* Definición de colores, timbres, atajos y plantillas rápidas para MultiCrono */
(function (global) {
  'use strict';

  const COLORS = [
    { id: 'cobalt', name: 'Cobalto' },
    { id: 'emerald', name: 'Esmeralda' },
    { id: 'amber', name: 'Ámbar' },
    { id: 'crimson', name: 'Carmesí' },
    { id: 'plum', name: 'Ciruela' },
    { id: 'teal', name: 'Cerceta' },
    { id: 'coral', name: 'Coral' },
    { id: 'lime', name: 'Lima' },
  ];

  const SOUNDS = [
    { id: 'beep', name: 'Pitido clásico (Beep)' },
    { id: 'bell', name: 'Campana de boxeo' },
    { id: 'gong', name: 'Gong' },
    { id: 'whistle', name: 'Silbato de entrenador' },
    { id: 'shriek', name: 'Bocina de marcador (Chicharra)' },
    { id: 'alarm', name: 'Alarma digital' },
    { id: 'double_beep', name: 'Doble pitido deportivo' },
    { id: 'ding', name: 'Timbre de mostrador (Ding)' },
    { id: 'woodblock', name: 'Claqueta de madera' },
    { id: 'horn', name: 'Claxon deportivo' },
    { id: 'marimba', name: 'Marimba' },
    { id: 'chime', name: 'Acorde cristal' },
  ];

  const VOICE_WORK_PRESETS = [
    { id: 'empieza', label: '{nombre}, empieza', template: '{nombre}, empieza' },
    { id: 'vamos', label: '¡Vamos, {nombre}!', template: '¡Vamos, {nombre}!' },
    { id: 'atope', label: '¡Vamos, {nombre}! ¡A tope!', template: '¡Vamos, {nombre}! ¡A tope!' },
    { id: 'arranca', label: '¡Tiempo, {nombre}! ¡Arranca!', template: '¡Tiempo, {nombre}! ¡Arranca!' },
    { id: 'custom', label: 'Texto personalizado', template: '' },
  ];

  const VOICE_REST_PRESETS = [
    { id: 'descanso', label: '{nombre}, descanso', template: '{nombre}, descanso' },
    { id: 'termina', label: '{nombre}, termina', template: '{nombre}, termina' },
    { id: 'acaba', label: '{nombre}, acaba', template: '{nombre}, acaba' },
    { id: 'descansa', label: '¡Bien, {nombre}! ¡Descansa!', template: '¡Bien, {nombre}! ¡Descansa!' },
    { id: 'para', label: '¡Para, {nombre}! ¡Recupera!', template: '¡Para, {nombre}! ¡Recupera!' },
    { id: 'custom', label: 'Texto personalizado', template: '' },
  ];

  const VOICE_STYLES = [
    { id: 'energetic', name: 'Motivador: ¡Vamos, {nombre}! ¡A tope!' },
    { id: 'coach', name: 'Entrenador: ¡Tiempo, {nombre}! ¡Arranca!' },
    { id: 'direct', name: 'Directo: {nombre}, empieza' },
    { id: 'custom', name: 'Texto personalizado' },
  ];

  const INTERVAL_PRESETS = [
    { label: '30 / 15', workSec: 30, restSec: 15, rounds: 8 },
    { label: '40 / 20', workSec: 40, restSec: 20, rounds: 6 },
    { label: '45 / 15', workSec: 45, restSec: 15, rounds: 6 },
    { label: '60 / 30', workSec: 60, restSec: 30, rounds: 5 },
    { label: 'Tabata 20 / 10', workSec: 20, restSec: 10, rounds: 8 },
    { label: 'Boxeo 3:00 / 1:00', workSec: 180, restSec: 60, rounds: 5 },
  ];

  const COUNTDOWN_PRESETS = [
    { label: '0:30', countdownSec: 30 },
    { label: '1:00', countdownSec: 60 },
    { label: '2:00', countdownSec: 120 },
    { label: '3:00', countdownSec: 180 },
    { label: '5:00', countdownSec: 300 },
    { label: '10:00', countdownSec: 600 },
  ];

  const TEMPLATES = [
    {
      id: 'tpl-4-intervalos',
      name: '4 personas en intervalos (40 / 20)',
      description: '4 bloques con 40 s de trabajo y 20 s de descanso durante 6 rondas.',
      timers: [
        { name: 'Persona 1', color: 'cobalt', sound: 'beep', workSec: 40, restSec: 20, rounds: 6 },
        { name: 'Persona 2', color: 'emerald', sound: 'bell', workSec: 40, restSec: 20, rounds: 6 },
        { name: 'Persona 3', color: 'amber', sound: 'whistle', workSec: 40, restSec: 20, rounds: 6 },
        { name: 'Persona 4', color: 'crimson', sound: 'shriek', workSec: 40, restSec: 20, rounds: 6 },
      ],
    },
    {
      id: 'tpl-2-boxeo',
      name: '2 personas en boxeo (3:00 / 1:00)',
      description: '2 bloques grandes de 3 minutos de asalto y 1 minuto de pausa.',
      timers: [
        { name: 'Esquina azul', color: 'cobalt', sound: 'bell', workSec: 180, restSec: 60, rounds: 5 },
        { name: 'Esquina roja', color: 'crimson', sound: 'horn', workSec: 180, restSec: 60, rounds: 5 },
      ],
    },
    {
      id: 'tpl-3-circuito',
      name: '3 personas en circuito (45 / 15)',
      description: '3 estaciones simultáneas con 45 s de carga y 15 s de cambio.',
      timers: [
        { name: 'Estación 1', color: 'emerald', sound: 'marimba', workSec: 45, restSec: 15, rounds: 8 },
        { name: 'Estación 2', color: 'coral', sound: 'pulse', workSec: 45, restSec: 15, rounds: 8 },
        { name: 'Estación 3', color: 'plum', sound: 'chime', workSec: 45, restSec: 15, rounds: 8 },
      ],
    },
    {
      id: 'tpl-6-rapido',
      name: '6 estaciones rápidas (30 / 15)',
      description: '6 bloques en pantalla con aviso cada 30 s de ejercicio y 15 s de descanso.',
      timers: [
        { name: 'Persona 1', color: 'cobalt', sound: 'beep', workSec: 30, restSec: 15, rounds: 6 },
        { name: 'Persona 2', color: 'emerald', sound: 'bell', workSec: 30, restSec: 15, rounds: 6 },
        { name: 'Persona 3', color: 'amber', sound: 'whistle', workSec: 30, restSec: 15, rounds: 6 },
        { name: 'Persona 4', color: 'crimson', sound: 'shriek', workSec: 30, restSec: 15, rounds: 6 },
        { name: 'Persona 5', color: 'plum', sound: 'gong', workSec: 30, restSec: 15, rounds: 6 },
        { name: 'Persona 6', color: 'teal', sound: 'alarm', workSec: 30, restSec: 15, rounds: 6 },
      ],
    },
  ];

  function generarId() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return 't-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function elegirDisponible(lista, usados, indice) {
    const libre = lista.find((item) => !usados.has(item.id));
    return libre ? libre.id : lista[indice % lista.length].id;
  }

  function createTimer(index, existingTimers, overrides) {
    const actuales = Array.isArray(existingTimers) ? existingTimers : [];
    const coloresUsados = new Set(actuales.map((t) => t.color));
    const sonidosUsados = new Set(actuales.map((t) => t.sound));

    const colorPorDefecto = elegirDisponible(COLORS, coloresUsados, index);
    const sonidoPorDefecto = elegirDisponible(SOUNDS, sonidosUsados, index);
    const numero = index + 1;

    const base = {
      id: generarId(),
      name: 'Persona ' + numero,
      color: colorPorDefecto,
      sound: sonidoPorDefecto,
      mode: 'interval',
      prepSec: 0,
      workSec: 40,
      restSec: 20,
      rounds: 6,
      infiniteRounds: false,
      countdownSec: 60,
      countdownBeeps: true,
      finalCount: 3,
      voiceEnabled: false,
      voiceStyle: 'direct',
      voiceWorkPreset: 'empieza',
      voiceRestPreset: 'descanso',
      voiceWorkText: '',
      voiceRestText: '',
      voiceWorkClipId: '',
      voiceRestClipId: '',
      status: 'idle',
      phase: 'work',
      currentRound: 1,
      remainingMs: 40000,
      phaseDurationMs: 40000,
      phaseEndTime: null,
      lastCountdownSec: null,
    };

    const combinado = Object.assign(base, overrides || {});
    if (combinado.mode === 'countdown') {
      combinado.phase = 'countdown';
      combinado.remainingMs = combinado.countdownSec * 1000;
      combinado.phaseDurationMs = combinado.countdownSec * 1000;
    } else {
      const iniciaEnPrep = combinado.prepSec > 0;
      combinado.phase = iniciaEnPrep ? 'prep' : 'work';
      const segs = iniciaEnPrep ? combinado.prepSec : combinado.workSec;
      combinado.remainingMs = segs * 1000;
      combinado.phaseDurationMs = segs * 1000;
    }
    return combinado;
  }

  function createInitialTimers(count) {
    const total = Math.max(1, Math.min(8, Number(count) || 4));
    const lista = [];
    for (let i = 0; i < total; i++) {
      lista.push(createTimer(i, lista));
    }
    return lista;
  }

  function getColorLabel(id) {
    const item = COLORS.find((c) => c.id === id);
    return item ? item.name : 'Cobalto';
  }

  function getSoundLabel(id) {
    if (id === 'pulse') return 'Claqueta de madera';
    const item = SOUNDS.find((s) => s.id === id);
    return item ? item.name : 'Pitido clásico (Beep)';
  }

  global.MultiCronoPresets = {
    COLORS,
    SOUNDS,
    VOICE_STYLES,
    VOICE_WORK_PRESETS,
    VOICE_REST_PRESETS,
    INTERVAL_PRESETS,
    COUNTDOWN_PRESETS,
    TEMPLATES,
    createTimer,
    createInitialTimers,
    getColorLabel,
    getSoundLabel,
  };
})(window);
