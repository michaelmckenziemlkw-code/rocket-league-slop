import { validGhost } from './ghost-lap.js';

let connection;

function database() {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('apex-ghosts', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('laps');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch(error => {
    connection = undefined;
    throw error;
  });
  return connection;
}

export async function loadGhost(key) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const request = db.transaction('laps').objectStore('laps').get(key);
    request.onsuccess = () => resolve(validGhost(request.result) ? request.result : null);
    request.onerror = () => reject(request.error);
  });
}

export async function saveBestGhost(key, candidate) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('laps', 'readwrite');
    const laps = transaction.objectStore('laps');
    const request = laps.get(key);
    let winner = candidate;
    request.onsuccess = () => {
      if (validGhost(request.result) && request.result.elapsedMs <= candidate.elapsedMs) winner = request.result;
      else laps.put(candidate, key);
    };
    transaction.oncomplete = () => resolve(winner);
    transaction.onabort = () => reject(transaction.error);
  });
}
