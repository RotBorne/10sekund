import { describe, it, expect } from 'vitest';

function obliczStatystykiWkladu({ okres = '30dni', domownicy = [] }) {
    const dozwoloneOkresy = ['30dni', 'miesiac', 'calosc'];
    if (!dozwoloneOkresy.includes(okres)) {
        throw new Error('Nieprawidłowy okres statystyk!');
    }

    const lista = Array.isArray(domownicy) ? domownicy : [];
    const wykonanoLacznie = lista.reduce((suma, osoba) => suma + (Number(osoba.wykonane) || 0), 0);

    const udzialy = lista.map((osoba) => {
        const wykonane = Number(osoba.wykonane) || 0;
        const procent = wykonanoLacznie > 0 ? Math.round((wykonane / wykonanoLacznie) * 100) : 0;
        return {
            id_uzytkownika: osoba.id_uzytkownika,
            login: osoba.login || 'użytkownik',
            wykonane,
            procent,
        };
    });

    return {
        okres,
        wykonano_lacznie: wykonanoLacznie,
        domownicy: udzialy,
    };
}

describe('2. Statystyki wkładu użytkownika — testy jednostkowe', () => {
    it('wylicza łączną liczbę wykonanych zadań oraz procentowy wkład każdego mieszkańca', () => {
        const wynik = obliczStatystykiWkladu({
            okres: '30dni',
            domownicy: [
                { id_uzytkownika: 1, login: 'Q', wykonane: 6 },
                { id_uzytkownika: 2, login: 'Marek', wykonane: 2 },
            ],
        });

        expect(wynik.wykonano_lacznie).toBe(8);
        expect(wynik.domownicy[0].procent).toBe(75);
        expect(wynik.domownicy[1].procent).toBe(25);
    });

    it('zwraca 0% dla każdego domownika gdy brak wykonanych zadań lub rzuca błąd dla złego okresu', () => {
        const puste = obliczStatystykiWkladu({
            okres: 'miesiac',
            domownicy: [
                { id_uzytkownika: 1, login: 'Q', wykonane: 0 },
                { id_uzytkownika: 2, login: 'Marek', wykonane: 0 },
            ],
        });

        expect(puste.wykonano_lacznie).toBe(0);
        expect(puste.domownicy[0].procent).toBe(0);
        expect(puste.domownicy[1].procent).toBe(0);

        expect(() =>
            obliczStatystykiWkladu({
                okres: 'niepoprawny',
                domownicy: [],
            })
        ).toThrow('Nieprawidłowy okres statystyk!');
    });
});