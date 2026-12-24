export const packs = [
  [1000, 150, 667],
  [3000, 125, 2400],
  [5000, 100, 5000],
  [10000, 90, 11111],
  [25000, 80, 31250],
  [50000, 70, 71429],
  [100000, 50, 200000],
].map(([base, paise, credits]) => ({
  id: String(base),
  base,
  paise,
  credits,
  gst: (base * 18) / 100,
  total: (base * 118) / 100,
}));
export const money = (value: number) =>
  "\u20b9" + value.toLocaleString("en-IN");
export const packFor = (id: unknown) => packs.find((p) => p.id === id);
