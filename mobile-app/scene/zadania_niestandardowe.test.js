import { describe, it, expect } from 'vitest';

function przygotujNiestandardoweZadanie({
  nazwaZadania,
  czyWspolnyKalendarz,
  idUzytkownika,
  login,
}) {
  if (!nazwaZadania || !nazwaZadania.trim()) {
    throw new Error('Wpisz nazwę zadania!');
  }

  return {
    nazwa_zadania: nazwaZadania.trim(),
    czy_w_kalendarzu: Boolean(czyWspolnyKalendarz),
    czy_wykonane: false,
    id_uzytkownika: idUzytkownika,
    login: login || 'użytkownik',
  };
}

describe('1. Niestandardowe zadania', () => {
  it('tworzy zadanie z autorem, statusem niewykonane i flagą wspólnego kalendarza', () => {
    const wynik = przygotujNiestandardoweZadanie({
      nazwaZadania: 'Posprzątać balkon',
      czyWspolnyKalendarz: true,
      idUzytkownika: 2,
      login: 'ola',
    });

    expect(wynik.nazwa_zadania).toBe('Posprzątać balkon');
    expect(wynik.czy_w_kalendarzu).toBe(true);
    expect(wynik.czy_wykonane).toBe(false);
    expect(wynik.login).toBe('ola');
  });

  it('rzuca błąd przy pustej nazwie zadania', () => {
    expect(() =>
      przygotujNiestandardoweZadanie({
        nazwaZadania: '   ',
        czyWspolnyKalendarz: false,
        idUzytkownika: 2,
        login: 'ola',
      })
    ).toThrow('Wpisz nazwę zadania!');
  });
});