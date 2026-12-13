import { describe, it, expect } from 'vitest';

function przypiszKolejnaOsobeWRotacji({
    nazwaZadania,
    uczestnicy,
    numerTygodnia = 0,
}) {
    if (!nazwaZadania || !nazwaZadania.trim()) {
        throw new Error('Wpisz nazwę zadania!');
    }
    if (!Array.isArray(uczestnicy) || uczestnicy.length === 0) {
        throw new Error('Wybierz co najmniej jedną osobę!');
    }

    const indeks = numerTygodnia % uczestnicy.length;
    const wykonawca = uczestnicy[indeks];

    return {
        nazwa_zadania: nazwaZadania.trim().toUpperCase(),
        numer_tygodnia: numerTygodnia,
        id_uzytkownika: wykonawca.id_uzytkownika,
        login: wykonawca.login || 'użytkownik',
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

        expect(tydzien1.login).toBe('Q');
        expect(tydzien2.login).toBe('Marek');
        expect(tydzien3.login).toBe('Q');
        expect(tydzien1.czas_powtarzania).toBe('rotacyjne');
    });

    it('rzuca błąd przy pustej liście uczestników rotacji', () => {
        expect(() =>
            przypiszKolejnaOsobeWRotacji({
                nazwaZadania: 'Odkurzanie',
                uczestnicy: [],
                numerTygodnia: 1,
            })
        ).toThrow('Wybierz co najmniej jedną osobę!');
    });
});