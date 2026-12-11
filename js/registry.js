/* CINEMORA — in-memory title registry so cards and buttons can stay declarative */

const titles = new Map();

export const remember = (list) => {
  for (const item of list || []) {
    if (item?.key) titles.set(item.key, item);
  }
  return list;
};

export const recall = (key) => titles.get(key) || null;
export const all = () => [...titles.values()];
