/* Biblioteca local de audios grabados con el micrófono en IndexedDB (sin backend) */
(function (global) {
  'use strict';

  const DB_NAME = 'multicrono_voice_db';
  const STORE_NAME = 'clips';
  const DB_VERSION = 1;

  function abrirBd() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB no disponible'));
        return;
      }
      const req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Error al abrir IndexedDB'));
    });
  }

  async function listClips() {
    try {
      const db = await abrirBd();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          const lista = Array.isArray(req.result) ? req.result : [];
          lista.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          resolve(lista);
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  }

  async function getClip(id) {
    if (!id) return null;
    try {
      const db = await abrirBd();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  async function saveClip(name, blob, durationMs) {
    const db = await abrirBd();
    const id = 'clip-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    const registro = {
      id,
      name: (name || 'Grabación').trim().slice(0, 32) || 'Grabación',
      blob,
      mimeType: blob.type || 'audio/webm',
      durationMs: Math.max(0, Math.round(durationMs || 0)),
      createdAt: Date.now(),
    };
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(registro);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return registro;
  }

  async function deleteClip(id) {
    if (!id) return;
    const db = await abrirBd();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  global.MultiCronoVoiceStore = {
    listClips,
    getClip,
    saveClip,
    deleteClip,
  };
})(window);
