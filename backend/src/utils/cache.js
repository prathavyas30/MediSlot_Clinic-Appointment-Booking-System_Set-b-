import NodeCache from 'node-cache';

export const DOCTORS_CACHE_KEY = 'doctors:all';
export const DOCTORS_CACHE_TTL_SECONDS = 60;

// Single shared NodeCache instance with 60-second default TTL
const appCache = new NodeCache({
  stdTTL: DOCTORS_CACHE_TTL_SECONDS,
  checkperiod: 15,
  useClones: true,
});

export function getCache(key) {
  return appCache.get(key);
}

export function setCache(key, value, ttlSeconds = DOCTORS_CACHE_TTL_SECONDS) {
  return appCache.set(key, value, ttlSeconds);
}

export function delCache(key) {
  return appCache.del(key);
}

export function getCacheStats() {
  return appCache.getStats();
}

export { appCache };
