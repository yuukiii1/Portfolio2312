// What a saved board layout may hold: part names, each with a few numbers
const FIELDS = ['x', 'y', 'scale', 'rot'];
const plain = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

export const validLayout = (layout) => plain(layout) && Object.entries(layout).every(([key, v]) => /^\w+$/.test(key) && plain(v)
  && Object.entries(v).every(([k, n]) => FIELDS.includes(k) && Number.isFinite(n) && (k !== 'scale' || n > 0)));
