/* Síntesis de 12 sonidos de entrenamiento de alta presencia con doble acento de inicio y compresor maestro */
(function (global) {
  'use strict';

  let audioCtx = null;
  let masterGain = null;
  let compresor = null;
  let postGain = null;
  let ruidoBuffer = null;
  let silenciado = false;
  let volumenMaestro = 0.85;
  let intensidadAudio = 2;
  let colaVoz = [];
  let hablando = false;
  let vozDesbloqueada = false;
  let utteranceActiva = null;
  let vozWatchdogId = null;

  const MULTIPLICADORES_INTENSIDAD = {
    1: 1.2,
    2: 2.6,
    3: 4.5,
  };

  const FRECUENCIAS_CONTEO = {
    beep: 860,
    bell: 1175,
    gong: 392,
    whistle: 1960,
    shriek: 1046,
    alarm: 1680,
    double_beep: 1320,
    ding: 1760,
    woodblock: 880,
    horn: 494,
    marimba: 784,
    pulse: 880,
    chime: 1175,
  };

  function aplicarGananciaMaestra() {
    if (masterGain && audioCtx) {
      const mult = MULTIPLICADORES_INTENSIDAD[intensidadAudio] || 2.6;
      masterGain.gain.setValueAtTime(silenciado ? 0 : volumenMaestro * mult, audioCtx.currentTime);
    }
    if (postGain && audioCtx) {
      postGain.gain.setValueAtTime(silenciado ? 0 : 1.75, audioCtx.currentTime);
    }
  }

  function obtenerContexto() {
    const AudioCtx = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) {
      audioCtx = new AudioCtx();
      masterGain = audioCtx.createGain();
      const mult = MULTIPLICADORES_INTENSIDAD[intensidadAudio] || 2.6;
      masterGain.gain.value = silenciado ? 0 : volumenMaestro * mult;

      /* Compresor + post-ganancia para alcanzar máxima presión sonora en altavoz de móvil sin distorsionar */
      compresor = audioCtx.createDynamicsCompressor();
      compresor.threshold.value = -8;
      compresor.knee.value = 4;
      compresor.ratio.value = 12;
      compresor.attack.value = 0.001;
      compresor.release.value = 0.08;

      postGain = audioCtx.createGain();
      postGain.gain.value = silenciado ? 0 : 1.75;

      masterGain.connect(compresor);
      compresor.connect(postGain);
      postGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function obtenerSalida(ctx) {
    if (!masterGain) {
      obtenerContexto();
    }
    return masterGain || ctx.destination;
  }

  function obtenerRuidoBuffer(ctx) {
    if (ruidoBuffer) return ruidoBuffer;
    const largo = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, largo, ctx.sampleRate);
    const datos = buffer.getChannelData(0);
    for (let i = 0; i < largo; i++) {
      datos[i] = Math.random() * 2 - 1;
    }
    ruidoBuffer = buffer;
    return buffer;
  }

  function unlock() {
    const ctx = obtenerContexto();
    if (ctx) {
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const fuente = ctx.createBufferSource();
        fuente.buffer = buffer;
        fuente.connect(ctx.destination);
        fuente.start(0);
      } catch {
        /* Ignoramos si el navegador bloquea antes del gesto */
      }
    }
    if (!vozDesbloqueada && global.speechSynthesis && typeof global.SpeechSynthesisUtterance === 'function') {
      vozDesbloqueada = true;
      try {
        global.speechSynthesis.getVoices();
        const u = new global.SpeechSynthesisUtterance('');
        u.volume = 0;
        u.lang = 'es-ES';
        global.speechSynthesis.speak(u);
      } catch {
        /* Ignorar si el dispositivo bloquea síntesis vacía */
      }
    }
  }

  function setMuted(valor) {
    silenciado = Boolean(valor);
    aplicarGananciaMaestra();
    if (silenciado) {
      colaVoz = [];
      hablando = false;
      utteranceActiva = null;
      if (vozWatchdogId) {
        clearTimeout(vozWatchdogId);
        vozWatchdogId = null;
      }
      if (global.speechSynthesis) {
        global.speechSynthesis.cancel();
      }
    }
  }

  function isMuted() {
    return silenciado;
  }

  function setVolume(valor) {
    const limpio = Number(valor);
    if (!Number.isFinite(limpio)) return;
    volumenMaestro = Math.max(0, Math.min(1, limpio));
    aplicarGananciaMaestra();
  }

  function getVolume() {
    return volumenMaestro;
  }

  function setIntensity(nivel) {
    const n = Number.parseInt(nivel, 10);
    intensidadAudio = [1, 2, 3].includes(n) ? n : 2;
    aplicarGananciaMaestra();
  }

  function getIntensity() {
    return intensidadAudio;
  }

  function tocarTono(ctx, opciones) {
    const inicio = opciones.inicio;
    const duracion = opciones.duracion;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = opciones.onda || 'sine';
    osc.frequency.setValueAtTime(opciones.freq, inicio);
    if (opciones.freqFin) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, opciones.freqFin), inicio + duracion);
    }

    if (opciones.filtroFreq) {
      const filtro = ctx.createBiquadFilter();
      filtro.type = opciones.filtroTipo || 'lowpass';
      filtro.frequency.setValueAtTime(opciones.filtroFreq, inicio);
      if (opciones.filtroQ) filtro.Q.value = opciones.filtroQ;
      osc.connect(filtro);
      filtro.connect(gain);
    } else {
      osc.connect(gain);
    }

    const volumen = opciones.volumen ?? 0.5;
    const ataque = opciones.ataque ?? 0.005;
    gain.gain.setValueAtTime(0.0001, inicio);
    gain.gain.linearRampToValueAtTime(volumen, inicio + ataque);
    if (opciones.sosten) {
      gain.gain.setValueAtTime(volumen * 0.94, inicio + Math.max(ataque, duracion * opciones.sosten));
    }
    gain.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);

    gain.connect(obtenerSalida(ctx));
    osc.start(inicio);
    osc.stop(inicio + duracion + 0.04);
  }

  function tocarCampana(ctx, inicio, factor, duracionFactor) {
    const d = duracionFactor || 1;
    const parciales = [
      { f: 784, d: 1.15 * d, v: 0.55 },
      { f: 1175, d: 0.85 * d, v: 0.34 },
      { f: 1568, d: 0.65 * d, v: 0.24 },
      { f: 2217, d: 0.45 * d, v: 0.16 },
      { f: 2960, d: 0.28 * d, v: 0.1 },
    ];
    parciales.forEach((p) => {
      tocarTono(ctx, {
        inicio,
        duracion: p.d,
        ataque: 0.003,
        freq: p.f * factor,
        onda: 'sine',
        volumen: p.v,
      });
    });
  }

  function tocarSilbato(ctx, inicio, duracion, freqBase) {
    const salida = obtenerSalida(ctx);

    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqBase, inicio);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(38, inicio);
    lfoGain.gain.setValueAtTime(175, inicio);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(gain);
    gain.connect(salida);

    gain.gain.setValueAtTime(0.0001, inicio);
    gain.gain.linearRampToValueAtTime(0.56, inicio + 0.015);
    gain.gain.setValueAtTime(0.52, inicio + duracion * 0.78);
    gain.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);

    osc.start(inicio);
    lfo.start(inicio);
    osc.stop(inicio + duracion + 0.03);
    lfo.stop(inicio + duracion + 0.03);

    /* Soplo de aire filtrado para realismo en altavoz de móvil */
    try {
      const ruido = ctx.createBufferSource();
      ruido.buffer = obtenerRuidoBuffer(ctx);
      const banda = ctx.createBiquadFilter();
      banda.type = 'bandpass';
      banda.frequency.value = freqBase;
      banda.Q.value = 5;
      const gRuido = ctx.createGain();
      gRuido.gain.setValueAtTime(0.0001, inicio);
      gRuido.gain.linearRampToValueAtTime(0.18, inicio + 0.012);
      gRuido.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
      ruido.connect(banda);
      banda.connect(gRuido);
      gRuido.connect(salida);
      ruido.start(inicio);
      ruido.stop(inicio + duracion + 0.02);
    } catch {
      /* Ignorar si falla el nodo de ruido */
    }
  }

  function dispararTimbre(ctx, rawId, modo, offset) {
    const soundId = rawId === 'pulse' ? 'woodblock' : rawId;
    const t0 = ctx.currentTime + (offset || 0);
    const esDescanso = modo === 'rest' || modo === 'prep';
    const factor = esDescanso ? 0.76 : 1;

    switch (soundId) {
      case 'beep': {
        /* Exactamente el mismo pitido (mismo tono y misma duración 0.45 s): 1 vez en Descanso, 2 veces en Trabajo */
        const tocarPitidoUnico = (inicio) => {
          tocarTono(ctx, { inicio, duracion: 0.45, freq: 860, onda: 'triangle', filtroFreq: 3200, sosten: 0.86, volumen: 0.68 });
          tocarTono(ctx, { inicio, duracion: 0.45, freq: 860, onda: 'sine', sosten: 0.86, volumen: 0.58 });
        };
        if (esDescanso) {
          tocarPitidoUnico(t0);
        } else {
          tocarPitidoUnico(t0);
          tocarPitidoUnico(t0 + 0.65);
        }
        break;
      }
      case 'bell': {
        /* Doble campanazo de boxeo al iniciar trabajo; campanazo único más grave en descanso */
        if (esDescanso) {
          tocarCampana(ctx, t0, 0.78, 0.9);
        } else {
          tocarCampana(ctx, t0, 1.0, 0.7);
          tocarCampana(ctx, t0 + 0.18, 1.02, 1.05);
        }
        break;
      }
      case 'gong': {
        /* Gong con cuerpo en medios para que suene potente también en altavoz de móvil */
        const graves = [
          { f: 146, d: 1.8, v: 0.56, o: 'sine' },
          { f: 220, d: 1.5, v: 0.36, o: 'triangle' },
          { f: 294, d: 1.2, v: 0.28, o: 'sine' },
          { f: 440, d: 0.9, v: 0.18, o: 'triangle' },
          { f: 660, d: 0.6, v: 0.1, o: 'sine' },
        ];
        graves.forEach((g) => {
          tocarTono(ctx, {
            inicio: t0,
            duracion: g.d,
            ataque: 0.015,
            freq: g.f * factor,
            freqFin: g.f * factor * 0.96,
            onda: g.o,
            volumen: g.v,
          });
        });
        break;
      }
      case 'whistle': {
        /* Doble pitazo de entrenador al iniciar trabajo; pitazo corto en descanso */
        if (esDescanso) {
          tocarSilbato(ctx, t0, 0.28, 2200);
        } else {
          tocarSilbato(ctx, t0, 0.13, 2750);
          tocarSilbato(ctx, t0 + 0.17, 0.38, 2860);
        }
        break;
      }
      case 'shriek': {
        /* Bocina / chicharra potente de cancha con doble toque al inicio */
        const b = esDescanso ? 700 : 940;
        if (esDescanso) {
          tocarTono(ctx, { inicio: t0, duracion: 0.34, freq: b, onda: 'sawtooth', filtroTipo: 'bandpass', filtroFreq: 1400, filtroQ: 1.8, sosten: 0.8, volumen: 0.52 });
          tocarTono(ctx, { inicio: t0, duracion: 0.34, freq: b + 18, onda: 'sawtooth', filtroTipo: 'bandpass', filtroFreq: 1450, filtroQ: 1.8, sosten: 0.8, volumen: 0.45 });
        } else {
          tocarTono(ctx, { inicio: t0, duracion: 0.14, freq: b, onda: 'sawtooth', filtroTipo: 'bandpass', filtroFreq: 1600, filtroQ: 1.8, sosten: 0.8, volumen: 0.5 });
          tocarTono(ctx, { inicio: t0, duracion: 0.14, freq: b + 18, onda: 'sawtooth', filtroTipo: 'bandpass', filtroFreq: 1650, filtroQ: 1.8, sosten: 0.8, volumen: 0.42 });
          tocarTono(ctx, { inicio: t0 + 0.18, duracion: 0.42, freq: b * 1.05, onda: 'sawtooth', filtroTipo: 'bandpass', filtroFreq: 1750, filtroQ: 1.8, sosten: 0.82, volumen: 0.56 });
          tocarTono(ctx, { inicio: t0 + 0.18, duracion: 0.42, freq: b * 1.05 + 20, onda: 'sawtooth', filtroTipo: 'bandpass', filtroFreq: 1800, filtroQ: 1.8, sosten: 0.82, volumen: 0.48 });
        }
        break;
      }
      case 'alarm': {
        /* Alarma digital de cronómetro de alta intensidad */
        const f = esDescanso ? 1420 : 2040;
        const repeticiones = esDescanso ? 3 : 4;
        for (let i = 0; i < repeticiones; i++) {
          tocarTono(ctx, {
            inicio: t0 + i * 0.11,
            duracion: 0.08,
            ataque: 0.003,
            freq: f,
            onda: 'square',
            filtroFreq: 3800,
            sosten: 0.78,
            volumen: 0.42,
          });
        }
        break;
      }
      case 'double_beep': {
        /* Doble pitido deportivo rápido y brillante */
        const f = esDescanso ? 980 : 1480;
        tocarTono(ctx, { inicio: t0, duracion: 0.12, freq: f, onda: 'square', filtroFreq: 3800, sosten: 0.72, volumen: 0.4 });
        tocarTono(ctx, { inicio: t0 + 0.15, duracion: 0.22, freq: esDescanso ? f * 0.82 : f * 1.2, onda: 'square', filtroFreq: 4200, sosten: 0.76, volumen: 0.44 });
        break;
      }
      case 'ding': {
        /* Doble toque de timbre de mostrador en trabajo; toque único en descanso */
        const tocarDing = (t, mult) => {
          tocarTono(ctx, { inicio: t, duracion: 0.85, ataque: 0.003, freq: 2093 * mult, onda: 'sine', volumen: 0.54 });
          tocarTono(ctx, { inicio: t, duracion: 0.5, ataque: 0.003, freq: 4186 * mult, onda: 'sine', volumen: 0.24 });
          tocarTono(ctx, { inicio: t, duracion: 0.22, ataque: 0.003, freq: 6200 * mult, onda: 'sine', volumen: 0.12 });
        };
        if (esDescanso) {
          tocarDing(t0, 0.78);
        } else {
          tocarDing(t0, 1.0);
          tocarDing(t0 + 0.17, 1.05);
        }
        break;
      }
      case 'woodblock': {
        /* Claqueta seca de entrenamiento con doble golpe al inicio */
        const f = esDescanso ? 640 : 880;
        tocarTono(ctx, { inicio: t0, duracion: 0.075, ataque: 0.002, freq: f, freqFin: f * 0.62, onda: 'triangle', volumen: 0.68 });
        if (!esDescanso) {
          tocarTono(ctx, { inicio: t0 + 0.12, duracion: 0.085, ataque: 0.002, freq: f * 1.25, freqFin: f * 0.78, onda: 'triangle', volumen: 0.7 });
        }
        break;
      }
      case 'horn': {
        /* Claxon deportivo con doble toque de arranque */
        const base = esDescanso ? 250 : 340;
        const tocarClaxon = (t, d) => {
          tocarTono(ctx, { inicio: t, duracion: d, freq: base, onda: 'sawtooth', filtroFreq: 1750, sosten: 0.75, volumen: 0.42 });
          tocarTono(ctx, { inicio: t, duracion: d, freq: base * 1.33, onda: 'sawtooth', filtroFreq: 1750, sosten: 0.75, volumen: 0.36 });
        };
        if (esDescanso) {
          tocarClaxon(t0, 0.36);
        } else {
          tocarClaxon(t0, 0.14);
          tocarClaxon(t0 + 0.18, 0.36);
        }
        break;
      }
      case 'marimba': {
        const notas = esDescanso ? [659, 523] : [523, 659, 784, 1046];
        notas.forEach((f, idx) => {
          tocarTono(ctx, { inicio: t0 + idx * 0.09, duracion: 0.28, freq: f, onda: 'triangle', volumen: 0.56 });
        });
        break;
      }
      case 'chime': {
        const acorde = esDescanso ? [1174, 987, 784] : [784, 987, 1318, 1568];
        acorde.forEach((f, idx) => {
          tocarTono(ctx, { inicio: t0 + idx * 0.075, duracion: 0.58, freq: f, onda: 'sine', volumen: 0.42 });
        });
        break;
      }
      default: {
        tocarTono(ctx, { inicio: t0, duracion: 0.12, freq: 1180, onda: 'square', filtroFreq: 3600, sosten: 0.75, volumen: 0.42 });
        tocarTono(ctx, { inicio: t0 + 0.16, duracion: 0.38, freq: 1480, onda: 'square', filtroFreq: 3800, sosten: 0.8, volumen: 0.45 });
      }
    }
  }

  function playEvent(soundId, eventType) {
    if (silenciado) return;
    const ctx = obtenerContexto();
    if (!ctx) return;

    if (eventType === 'countdown') {
      /* Cuenta atrás 3-2-1 con el mismo cuerpo lleno y potente (sin cambiar de timbre) */
      const freq = FRECUENCIAS_CONTEO[soundId] || 860;
      tocarTono(ctx, {
        inicio: ctx.currentTime,
        duracion: 0.13,
        ataque: 0.004,
        freq,
        onda: 'triangle',
        filtroFreq: 3200,
        sosten: 0.78,
        volumen: 0.62,
      });
      tocarTono(ctx, {
        inicio: ctx.currentTime,
        duracion: 0.13,
        ataque: 0.004,
        freq,
        onda: 'sine',
        sosten: 0.78,
        volumen: 0.52,
      });
      return;
    }

    if (eventType === 'finish') {
      dispararTimbre(ctx, soundId, 'work', 0);
      dispararTimbre(ctx, soundId, 'work', 0.48);
      return;
    }

    dispararTimbre(ctx, soundId, eventType, 0);
  }

  function elegirVozEspanol() {
    if (!global.speechSynthesis || typeof global.speechSynthesis.getVoices !== 'function') return null;
    const voces = global.speechSynthesis.getVoices();
    if (!voces || voces.length === 0) return null;
    const enEspanol = voces.filter((v) => v.lang && v.lang.toLowerCase().startsWith('es'));
    if (enEspanol.length === 0) return null;

    const esEsp = enEspanol.filter((v) => v.lang.toLowerCase().includes('es-es'));
    const candidatas = esEsp.length > 0 ? esEsp : enEspanol;
    const locales = candidatas.filter((v) => v.localService);
    const grupo = locales.length > 0 ? locales : candidatas;

    const preferida = grupo.find((v) => /natural|google|helena|laura|pablo|monica|jorge|lucia/i.test(v.name));
    return preferida || grupo[0];
  }

  function procesarColaVoz() {
    if (silenciado || hablando || colaVoz.length === 0) return;
    if (!global.speechSynthesis || typeof global.SpeechSynthesisUtterance !== 'function') {
      colaVoz = [];
      return;
    }

    if (global.speechSynthesis.paused) {
      try {
        global.speechSynthesis.resume();
      } catch {
        /* Ignorar */
      }
    }

    const texto = colaVoz.shift();
    const locucion = new global.SpeechSynthesisUtterance(texto);
    const voz = elegirVozEspanol();
    if (voz) {
      locucion.voice = voz;
      locucion.lang = voz.lang;
    } else {
      locucion.lang = 'es-ES';
    }
    locucion.rate = 1.08;
    locucion.pitch = 1.06;
    locucion.volume = 1;

    /* Guardar referencia activa y watchdog para evitar que Android/Chrome congele la cola */
    utteranceActiva = locucion;
    hablando = true;

    const finalizar = function () {
      if (vozWatchdogId) {
        clearTimeout(vozWatchdogId);
        vozWatchdogId = null;
      }
      if (utteranceActiva === locucion) {
        utteranceActiva = null;
      }
      hablando = false;
      procesarColaVoz();
    };

    locucion.onend = finalizar;
    locucion.onerror = finalizar;
    vozWatchdogId = setTimeout(finalizar, 4500);

    try {
      global.speechSynthesis.speak(locucion);
    } catch {
      finalizar();
    }
  }

  function speak(text) {
    if (silenciado || !text) return;
    if (colaVoz.length >= 6) {
      colaVoz.shift();
    }
    colaVoz.push(text);
    procesarColaVoz();
  }

  async function playVoiceClip(clipId) {
    if (silenciado || !clipId || !global.MultiCronoVoiceStore) return false;
    try {
      const registro = await global.MultiCronoVoiceStore.getClip(clipId);
      if (!registro || !registro.blob) return false;

      const ctx = obtenerContexto();
      if (ctx && typeof registro.blob.arrayBuffer === 'function') {
        try {
          const buf = await registro.blob.arrayBuffer();
          const audioBuf = await ctx.decodeAudioData(buf.slice(0));
          const fuente = ctx.createBufferSource();
          fuente.buffer = audioBuf;
          const gananciaClip = ctx.createGain();
          gananciaClip.gain.value = 1.25;
          fuente.connect(gananciaClip);
          gananciaClip.connect(obtenerSalida(ctx));
          fuente.start(0);
          return true;
        } catch {
          /* Fallback a HTMLAudioElement si el formato no decodifica en AudioContext */
        }
      }

      const url = global.URL.createObjectURL(registro.blob);
      const audio = new global.Audio(url);
      audio.volume = volumenMaestro;
      const limpiar = () => global.URL.revokeObjectURL(url);
      audio.addEventListener('ended', limpiar, { once: true });
      audio.addEventListener('error', limpiar, { once: true });
      await audio.play();
      return true;
    } catch {
      return false;
    }
  }

  function buildVoiceText(timer, eventType) {
    const nombre = (timer && timer.name) || 'Equipo';
    const estilo = (timer && timer.voiceStyle) || 'energetic';

    if (estilo === 'custom') {
      const tpl = eventType === 'rest'
        ? (timer.voiceRestText || '').trim()
        : (timer.voiceWorkText || '').trim();
      if (tpl) {
        return tpl.replace(/\{nombre\}/gi, nombre);
      }
    }

    if (estilo === 'coach') {
      const mapaCoach = {
        prep: '¡Prepárate, ' + nombre + '!',
        work: '¡Tiempo, ' + nombre + '! ¡Arranca!',
        rest: '¡Para, ' + nombre + '! ¡Recupera!',
        finish: '¡Muy bien, ' + nombre + '! ¡Terminado!',
      };
      return mapaCoach[eventType] || '';
    }

    if (estilo === 'direct') {
      const mapaDirect = {
        prep: nombre + ', prepárate',
        work: nombre + ', empieza',
        rest: nombre + ', descanso',
        finish: nombre + ', terminado',
      };
      return mapaDirect[eventType] || '';
    }

    const mapaEnergetic = {
      prep: '¡Listos, ' + nombre + '!',
      work: '¡Vamos, ' + nombre + '! ¡A tope!',
      rest: '¡Bien, ' + nombre + '! ¡Descansa!',
      finish: '¡Conseguido, ' + nombre + '! ¡Buen trabajo!',
    };
    return mapaEnergetic[eventType] || '';
  }

  function announceEvent(timer, eventType) {
    if (silenciado || !timer || !timer.voiceEnabled) return;

    const clipId = eventType === 'work'
      ? timer.voiceWorkClipId
      : eventType === 'rest'
        ? timer.voiceRestClipId
        : '';

    if (clipId) {
      playVoiceClip(clipId).then((reproducido) => {
        if (!reproducido) {
          const frase = buildVoiceText(timer, eventType);
          if (frase) speak(frase);
        }
      });
      return;
    }

    const frase = buildVoiceText(timer, eventType);
    if (frase) {
      speak(frase);
    }
  }

  function vibrate(pattern) {
    if (silenciado) return;
    if (global.navigator && typeof global.navigator.vibrate === 'function') {
      try {
        global.navigator.vibrate(pattern);
      } catch {
        /* Ignoramos si el dispositivo no admite vibración */
      }
    }
  }

  global.MultiCronoAudio = {
    unlock,
    setMuted,
    isMuted,
    setVolume,
    getVolume,
    setIntensity,
    getIntensity,
    playEvent,
    playVoiceClip,
    buildVoiceText,
    speak,
    announceEvent,
    vibrate,
  };
})(window);
