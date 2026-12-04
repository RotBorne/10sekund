// Paleta 10 pastelowych kolorów przydzielanych automatycznie zadaniom po stronie frontendu
export const PALETA_KOLOROW = [
  '#F3A6C8', // pastelowy różowy — jak Odkurzanie
  '#E8D59E', // pastelowy kremowo-żółty — jak Podlewanie
  '#C3B6F2', // pastelowy lawendowy — jak Pranie
  '#A6E6B4', // pastelowy miętowo-zielony — jak Śmieci
  '#A5D8FF', // pastelowy błękitny
  '#F8C49C', // pastelowy brzoskwiniowo-morelowy
  '#99E2D8', // pastelowy turkusowo-morski
  '#F5B2B2', // pastelowy koralowo-łososiowy
  '#D4E49C', // pastelowy limonkowo-pistacjowy
  '#E4B8E8', // pastelowy wrzosowo-liliowy
];

// Paleta kolorów dla okrągłych awatarów domowników
export const AVATAR_COLORS = [
  '#b8860b',
  '#5d3a6e',
  '#2e5d34',
  '#a0522d',
  '#2c5d63',
  '#8B0000',
  '#4b72d6',
];

/**
 * Automatycznie przydziela każdemu aktywnemu obowiązkowi kolor z palety 10 kolorów.
 * Lista jest sortowana rosnąco po id_obowiazku, dzięki czemu dopóki aktywnych
 * obowiązków jest <= 10, kolory się nie powtarzają, a po usunięciu zadania
 * jego kolor wraca do puli dla kolejnych nowych zadań. Powyżej 10 zadań kolory
 * powtarzają się cyklicznie (index % 10).
 * @param {Array} obowiazki
 * @returns {Object} mapa { [id_obowiazku]: kolor, [nazwa_obowiazku_upper]: kolor }
 */
export const zbudujMapeKolorowObowiazkow = (obowiazki = []) => {
  const posortowane = [...obowiazki].sort(
    (a, b) => Number(a.id_obowiazku || a.id_zadania || 0) - Number(b.id_obowiazku || b.id_zadania || 0)
  );
  const mapaPoId = {};
  const mapaPoNazwie = {};

  posortowane.forEach((item, index) => {
    const kolor = PALETA_KOLOROW[index % PALETA_KOLOROW.length];
    const id = item.id_obowiazku ?? item.id_zadania;
    if (id !== undefined && id !== null) {
      mapaPoId[id] = kolor;
    }
    const nazwa = (item.nazwa_obowiazku || item.nazwa_zadania || '').trim().toUpperCase();
    if (nazwa && !mapaPoNazwie[nazwa]) {
      mapaPoNazwie[nazwa] = kolor;
    }
  });

  return { mapaPoId, mapaPoNazwie };
};

export const pobierzKolorAwatara = (idUzytkownika) => {
  const idx = Math.abs(Number(idUzytkownika) || 0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
};
