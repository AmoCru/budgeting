// @flow

export function loadJSON(key: string, fallback: any): any {
  try {
    if (typeof window === 'undefined') return fallback;
    const storedValue = window.localStorage.getItem(key);
    return storedValue ? JSON.parse(storedValue) : fallback;
  } catch (error) {
    return fallback;
  }
}

export function saveJSON(key: string, value: any): boolean {
  try {
    if (typeof window === 'undefined') return false;
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    return false;
  }
}
