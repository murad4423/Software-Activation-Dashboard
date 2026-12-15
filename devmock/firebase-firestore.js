// Mock of firebase/firestore: collections from data.js, never changing.
import { rows } from './data.js';

export const getFirestore = () => ({});
export const collection = (_db, path) => ({ path });
export const doc = (_db, path, id) => ({ path, id, doc: true });
export const query = (c) => c;
export const where = () => null;
export const orderBy = () => null;
export const limit = () => null;
export function onSnapshot(ref, next) {
  setTimeout(() => {
    if (ref.doc) {
      const d = (rows(ref.path) || []).find((x) => x.id === ref.id);
      next({ exists: () => !!d, data: () => d });
    } else {
      next({ docs: (rows(ref.path) || []).map((d) => ({ id: d.id, data: () => d })) });
    }
  }, 120);
  return () => {};
}
