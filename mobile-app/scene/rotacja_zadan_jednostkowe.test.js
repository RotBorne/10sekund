import { describe, it, expect } from 'vitest';

function przypiszKolejnaOsobeWRotacji({
  nazwaZadania,
  uczestnicy,
  numerTygodnia = 0,
}) {
  if (!nazwaZadania || !String(nazwaZadania).trim()) {
    throw new Error('Wpisz nazwę zadania!');
  }
  if (!Array.isArray(uczestnicy) || uczestnicy.length === 0) {
    throw new Error('Wybierz co najmniej jedną osobę!');
  }

  const indeks = numerTygodnia % uczestnicy.length;
  const wykonawca = uczestnicy[indeks];
  const idUzytkownika =
    typeof wykonawca === 'object' ? wykonawca.id_uzytkownika : wykonawca;
  const login =
    typeof wykonawca === 'object' ? wykonawca.login || 'użytkownik' : undefined;

  return {
    nazwa_zadania: String(nazwaZadania).trim().toUpperCase(),
    numer_tygodnia: numerTygodnia,
    id_uzytkownika: idUzytkownika,
    ...(login ? { login } : {}),
    czy_w_kalendarzu: true,
    czy_wykonane: false,
    czas_powtarzania: 'rotacyjne',
  };
}

describe('5. Cotygodniowa rotacja obowiązków', () => {
  it('przesuwa przydział zadania na kolejnych użytkowników w kolejnych tygodniach', () => {
    const uczestnicy = [
      { id_uzytkownika: 1, login: 'Q' },
      { id_uzytkownika: 2, login: 'Marek' },
    ];

    const tydzien1 = przypiszKolejnaOsobeWRotacji({
      nazwaZadania: 'Odkurzanie',
      uczestnicy,
      numerTygodnia: 0,
    });
    const tydzien2 = przypiszKolejnaOsobeWRotacji({
      nazwaZadania: 'Odkurzanie',
      uczestnicy,
      numerTygodnia: 1,
    });
    const tydzien3 = przypiszKolejnaOsobeWRotacji({
      nazwaZadania: 'Odkurzanie',
      uczestnicy,
      numerTygodnia: 2,
    });

    expect(tydzien1.nazwa_zadania).toBe('ODKURZANIE');
    expect(tydzien1.login).toBe('Q');
    expect(tydzien1.id_uzytkownika).toBe(1);
    expect(tydzien2.login).toBe('Marek');
    expect(tydzien2.id_uzytkownika).toBe(2);
    expect(tydzien3.login).toBe('Q');
    expect(tydzien3.id_uzytkownika).toBe(1);
    expect(tydzien1.czas_powtarzania).toBe('rotacyjne');
    expect(tydzien1.czy_w_kalendarzu).toBe(true);
    expect(tydzien1.czy_wykonane).toBe(false);
  });

  it('rzuca błąd przy pustej liście uczestników rotacji lub pustej nazwie zadania', () => {
    expect(() =>
      przypiszKolejnaOsobeWRotacji({
        nazwaZadania: 'Odkurzanie',
        uczestnicy: [],
        numerTygodnia: 1,
      })
    ).toThrow('Wybierz co najmniej jedną osobę!');

    expect(() =>
      przypiszKolejnaOsobeWRotacji({
        nazwaZadania: '   ',
        uczestnicy: [{ id_uzytkownika: 1, login: 'Q' }],
        numerTygodnia: 0,
      })
    ).toThrow('Wpisz nazwę zadania!');
  });
});