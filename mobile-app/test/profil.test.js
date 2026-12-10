import { describe, it, expect } from 'vitest';
import {
  parsujDateDoBazy,
  przygotujNiestandardoweZadanie,
} from '../scene/profil.js';

describe('Historyjka 1', () => {
  it('tworzy zadanie z autorem, statusem niewykonane i flagą wspólnego kalendarza', () => {
    const zadanie = przygotujNiestandardoweZadanie({
      nazwaZadania: '  Wynieść śmieci',
      dataZadania: '15-12-2026',
      czyWspolnyKalendarz: true,
      idUzytkownika: 7,
      login: 'ania',
    });

    expect(zadanie).toEqual({
      nazwa_zadania: 'Wynieść śmieci',
      data_zadania: '2026-12-15',
      czy_w_kalendarzu: true,
      czy_wykonane: false,
      id_uzytkownika: 7,
      login: 'ania',
    });
  });

  it('ustawia czy_w_kalendarzu na false, gdy zadanie nie ma trafić do wspólnego kalendarza', () => {
    const zadanie = przygotujNiestandardoweZadanie({
      nazwaZadania: 'Odebrać paczkę',
      dataZadania: '',
      czyWspolnyKalendarz: false,
      idUzytkownika: 3,
      login: 'tomek',
    });

    expect(zadanie.czy_w_kalendarzu).toBe(false);
    expect(zadanie.data_zadania).toBeNull();
    expect(zadanie.czy_wykonane).toBe(false);
  });

  it('błąd, gdy nazwa zadania jest pusta', () => {
    expect(() =>
      przygotujNiestandardoweZadanie({
        nazwaZadania: '   ',
        dataZadania: '15-12-2026',
        czyWspolnyKalendarz: true,
        idUzytkownika: 7,
        login: 'ania',
      })
    ).toThrow('Wpisz nazwę zadania!');
  });

  it('konwert daty DD.MM.YYYY na RRRR-MM-DD', () => {
    expect(parsujDateDoBazy('5.12.2026')).toBe('2026-12-05');
  });
});