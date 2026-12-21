/* Motor de intervalos y cuentas atrás sin deriva basado en marcas de tiempo Date.now() */
(function (root) {
  'use strict';

  function formatTime(ms) {
    const segundosTotales = Math.max(0, Math.ceil((ms || 0) / 1000));
    const minutos = Math.floor(segundosTotales / 60);
    const segundos = segundosTotales % 60;
    const mm = minutos < 10 ? '0' + minutos : String(minutos);
    const ss = segundos < 10 ? '0' + segundos : String(segundos);
    return mm + ':' + ss;
  }

  function initialPhase(timer) {
    if (timer.mode === 'countdown') {
      return {
        phase: 'countdown',
        durationMs: Math.max(1000, (timer.countdownSec || 60) * 1000),
        round: 1,
      };
    }
    if ((timer.prepSec || 0) > 0) {
      return {
        phase: 'prep',
        durationMs: timer.prepSec * 1000,
        round: 1,
      };
    }
    return {
      phase: 'work',
      durationMs: Math.max(1000, (timer.workSec || 40) * 1000),
      round: 1,
    };
  }

  function resetTimer(timer) {
    const inicio = initialPhase(timer);
    timer.status = 'idle';
    timer.phase = inicio.phase;
    timer.currentRound = inicio.round;
    timer.remainingMs = inicio.durationMs;
    timer.phaseDurationMs = inicio.durationMs;
    timer.phaseEndTime = null;
    timer.lastCountdownSec = null;
    return timer;
  }

  function startTimer(timer, now) {
    const instante = typeof now === 'number' ? now : Date.now();
    const desdeInicio = timer.status === 'idle' || timer.status === 'finished';
    if (timer.status === 'finished') {
      resetTimer(timer);
    }
    timer.status = 'running';
    timer.phaseEndTime = instante + Math.max(0, timer.remainingMs);
    if (desdeInicio) {
      return timer.phase === 'prep' ? ['prep'] : ['work'];
    }
    return [];
  }

  function pauseTimer(timer, now) {
    const instante = typeof now === 'number' ? now : Date.now();
    if (timer.status !== 'running') return;
    timer.remainingMs = Math.max(0, (timer.phaseEndTime || instante) - instante);
    timer.status = 'paused';
    timer.phaseEndTime = null;
  }

  function calcularSiguienteFase(timer) {
    if (timer.mode === 'countdown') {
      return { done: true };
    }

    if (timer.phase === 'prep') {
      return {
        done: false,
        phase: 'work',
        round: 1,
        durationMs: Math.max(1000, (timer.workSec || 40) * 1000),
        event: 'work',
      };
    }

    if (timer.phase === 'work') {
      if ((timer.restSec || 0) > 0) {
        return {
          done: false,
          phase: 'rest',
          round: timer.currentRound,
          durationMs: timer.restSec * 1000,
          event: 'rest',
        };
      }
      if (!timer.infiniteRounds && timer.currentRound >= timer.rounds) {
        return { done: true };
      }
      return {
        done: false,
        phase: 'work',
        round: timer.currentRound + 1,
        durationMs: Math.max(1000, (timer.workSec || 40) * 1000),
        event: 'work',
      };
    }

    if (timer.phase === 'rest') {
      if (!timer.infiniteRounds && timer.currentRound >= timer.rounds) {
        return { done: true };
      }
      return {
        done: false,
        phase: 'work',
        round: timer.currentRound + 1,
        durationMs: Math.max(1000, (timer.workSec || 40) * 1000),
        event: 'work',
      };
    }

    return { done: true };
  }

  function prevPhase(timer, now) {
    const instante = typeof now === 'number' ? now : Date.now();
    timer.lastCountdownSec = null;

    if (timer.mode === 'countdown') {
      const duracion = Math.max(1000, (timer.countdownSec || 60) * 1000);
      timer.phase = 'countdown';
      timer.phaseDurationMs = duracion;
      timer.remainingMs = duracion;
      if (timer.status === 'finished') {
        timer.status = 'idle';
        timer.phaseEndTime = null;
      } else if (timer.status === 'running') {
        timer.phaseEndTime = instante + duracion;
      } else {
        timer.phaseEndTime = null;
      }
      return [];
    }

    let nuevaFase = 'work';
    let nuevaRonda = timer.currentRound;
    let duracionMs = Math.max(1000, (timer.workSec || 40) * 1000);

    if (timer.status === 'finished' || timer.phase === 'done') {
      nuevaRonda = timer.infiniteRounds ? timer.currentRound : Math.max(1, timer.rounds || 1);
      if ((timer.restSec || 0) > 0) {
        nuevaFase = 'rest';
        duracionMs = timer.restSec * 1000;
      } else {
        nuevaFase = 'work';
        duracionMs = Math.max(1000, (timer.workSec || 40) * 1000);
      }
      timer.status = 'paused';
    } else if (timer.phase === 'rest') {
      nuevaFase = 'work';
      nuevaRonda = timer.currentRound;
      duracionMs = Math.max(1000, (timer.workSec || 40) * 1000);
    } else if (timer.phase === 'work') {
      if (timer.currentRound > 1) {
        nuevaRonda = timer.currentRound - 1;
        if ((timer.restSec || 0) > 0) {
          nuevaFase = 'rest';
          duracionMs = timer.restSec * 1000;
        } else {
          nuevaFase = 'work';
          duracionMs = Math.max(1000, (timer.workSec || 40) * 1000);
        }
      } else if ((timer.prepSec || 0) > 0) {
        nuevaFase = 'prep';
        nuevaRonda = 1;
        duracionMs = timer.prepSec * 1000;
      } else {
        nuevaFase = 'work';
        nuevaRonda = 1;
        duracionMs = Math.max(1000, (timer.workSec || 40) * 1000);
      }
    } else if (timer.phase === 'prep') {
      nuevaFase = 'prep';
      nuevaRonda = 1;
      duracionMs = Math.max(1000, (timer.prepSec || 1) * 1000);
    }

    timer.phase = nuevaFase;
    timer.currentRound = nuevaRonda;
    timer.phaseDurationMs = duracionMs;
    timer.remainingMs = duracionMs;
    if (timer.status === 'running') {
      timer.phaseEndTime = instante + duracionMs;
    } else {
      timer.phaseEndTime = null;
    }
    return [];
  }

  function skipPhase(timer, now) {
    const instante = typeof now === 'number' ? now : Date.now();
    if (timer.status === 'finished') {
      resetTimer(timer);
      return [];
    }

    const siguiente = calcularSiguienteFase(timer);
    timer.lastCountdownSec = null;

    if (siguiente.done) {
      timer.status = 'finished';
      timer.phase = 'done';
      timer.remainingMs = 0;
      timer.phaseEndTime = null;
      return ['finish'];
    }

    timer.phase = siguiente.phase;
    timer.currentRound = siguiente.round;
    timer.phaseDurationMs = siguiente.durationMs;
    timer.remainingMs = siguiente.durationMs;
    if (timer.status === 'running') {
      timer.phaseEndTime = instante + siguiente.durationMs;
    } else {
      timer.phaseEndTime = null;
    }
    return [siguiente.event];
  }

  function tickTimer(timer, now) {
    const eventos = [];
    if (timer.status !== 'running' || !timer.phaseEndTime) {
      return eventos;
    }

    let pasos = 0;
    while (timer.status === 'running' && pasos < 12) {
      pasos += 1;
      const restante = timer.phaseEndTime - now;

      if (restante > 0) {
        timer.remainingMs = restante;
        const limiteAviso = typeof timer.finalCount === 'number'
          ? Math.max(0, Math.min(10, Math.round(timer.finalCount)))
          : (timer.countdownBeeps ? 3 : 0);
        if (limiteAviso > 0) {
          const segEntero = Math.ceil(restante / 1000);
          if (segEntero >= 1 && segEntero <= limiteAviso && timer.lastCountdownSec !== segEntero) {
            timer.lastCountdownSec = segEntero;
            eventos.push('countdown');
          }
        }
        break;
      }

      /* El tramo actual ha llegado a cero; calculamos el exceso de tiempo para evitar deriva */
      const exceso = -restante;
      timer.lastCountdownSec = null;
      const siguiente = calcularSiguienteFase(timer);

      if (siguiente.done) {
        timer.status = 'finished';
        timer.phase = 'done';
        timer.remainingMs = 0;
        timer.phaseEndTime = null;
        eventos.push('finish');
        break;
      }

      timer.phase = siguiente.phase;
      timer.currentRound = siguiente.round;
      timer.phaseDurationMs = siguiente.durationMs;
      timer.phaseEndTime = now + Math.max(0, siguiente.durationMs - exceso);
      timer.remainingMs = Math.max(0, timer.phaseEndTime - now);
      eventos.push(siguiente.event);

      if (timer.remainingMs > 0) {
        break;
      }
    }

    return eventos;
  }

  function getProgress(timer) {
    if (timer.status === 'finished' || timer.phase === 'done') return 1;
    if (!timer.phaseDurationMs || timer.phaseDurationMs <= 0) return 0;
    const progreso = 1 - Math.max(0, timer.remainingMs) / timer.phaseDurationMs;
    return Math.max(0, Math.min(1, progreso));
  }

  function getPhaseLabel(timer) {
    if (timer.status === 'finished' || timer.phase === 'done') return 'Terminado';
    if (timer.status === 'idle') {
      if (timer.mode === 'countdown') return 'Listo';
      return timer.phase === 'prep' ? 'Preparación' : 'Listo';
    }
    if (timer.status === 'paused') {
      return 'En pausa';
    }
    if (timer.phase === 'prep') return 'Preparación';
    if (timer.phase === 'rest') return 'Descanso';
    if (timer.phase === 'countdown') return 'En marcha';
    return 'Trabajo';
  }

  function getRoundCompact(timer) {
    if (timer.mode === 'countdown') {
      return '';
    }
    if (timer.infiniteRounds) {
      return String(timer.currentRound);
    }
    return timer.currentRound + ' / ' + timer.rounds;
  }

  function getRoundLabel(timer) {
    if (timer.mode === 'countdown') {
      return 'Cuenta atrás';
    }
    if (timer.infiniteRounds) {
      return 'Ronda ' + timer.currentRound;
    }
    return 'Ronda ' + timer.currentRound + ' de ' + timer.rounds;
  }

  const api = {
    formatTime,
    initialPhase,
    resetTimer,
    startTimer,
    pauseTimer,
    prevPhase,
    skipPhase,
    tickTimer,
    getProgress,
    getPhaseLabel,
    getRoundCompact,
    getRoundLabel,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.MultiCronoEngine = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
