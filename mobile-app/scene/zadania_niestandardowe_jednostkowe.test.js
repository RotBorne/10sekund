import { describe, it, expect, vi } from 'vitest';

// Data w formacie DD.MM.RRRR (do UI)
const formatujDateNaPL = (d) => {
    const dzien = String(d.getDate()).padStart(2, '0');
    const miesiac = String(d.getMonth() + 1).padStart(2, '0');
    const rok = d.getFullYear();
    return `${dzien}.${miesiac}.${rok}`;
};

// Data w formacie RRRR-MM-DD (do bazy)
const formatujDateDoBazy = (d) => {
    const rok = d.getFullYear();
    const miesiac = String(d.getMonth() + 1).padStart(2, '0');
    const dzien = String(d.getDate()).padStart(2, '0');
    return `${rok}-${miesiac}-${dzien}`;
};

// Cofamy do poniedziałku (niedziela = 0, stąd -6)
const pobierzPoczatekTygodnia = (data) => {
    const d = new Date(data);
    const dzienTygodnia = d.getDay();
    const roznica = d.getDate() - dzienTygodnia + (dzienTygodnia === 0 ? -6 : 1);
    return new Date(d.setDate(roznica));
};

// Obraca wpisaną datę na RRRR-MM-DD
const parsujDateZadania = (dataZadania) => {
    const wpisanaData = (dataZadania || '').trim();
    if (!wpisanaData) return null; // brak daty

    const separator = wpisanaData.includes('.') ? '.' : '-';
    const czesci = wpisanaData.split(separator);
    if (czesci.length === 3) {
        if (czesci[0].length <= 2 && czesci[2].length === 4) {
            return `${czesci[2]}-${czesci[1].padStart(2, '0')}-${czesci[0].padStart(2, '0')}`;
        } else if (czesci[0].length === 4) {
            return `${czesci[0]}-${czesci[1].padStart(2, '0')}-${czesci[2].padStart(2, '0')}`;
        }
    }
    return wpisanaData;
};

// Buduje paczkę danych i wysyła POST z nowym zadaniem
const utworzZadanieRequest = async ({
    nazwaZadania,
    dataZadania,
    idUzytkownika,
    apiUrl = 'http://localhost:5000',
    fetchFn = fetch,
}) => {
    if (!nazwaZadania || !nazwaZadania.trim()) {
        return { ok: false, komunikat: 'Wpisz nazwę zadania!' };
    }

    const payload = {
        nazwa_zadania: nazwaZadania.trim(),
        data_zadania: parsujDateZadania(dataZadania),
        czy_w_kalendarzu: false, // na start poza wspólnym kalendarzem
        id_uzytkownika: idUzytkownika,
    };

    const response = await fetchFn(`${apiUrl}/api/zadania`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });

    return { ok: response.ok, komunikat: '', payload };
};

describe('1. Niestandardowe zadania — testy jednostkowe', () => {
    it('formatuje datę do formatu PL i do bazy', () => {
        const data = new Date(2026, 11, 5); // 5.12.2026
        expect(formatujDateNaPL(data)).toBe('05.12.2026');
        expect(formatujDateDoBazy(data)).toBe('2026-12-05');
    });

    it('wyznacza poniedziałek jako początek tygodnia (również dla niedzieli)', () => {
        const niedziela = new Date(2026, 11, 20); // 20.12.2026 -> poniedziałek 14.12
        const poniedzialek = pobierzPoczatekTygodnia(niedziela);
        expect(formatujDateDoBazy(poniedzialek)).toBe('2026-12-14');
    });

    it('parsuje datę z DD-MM-YYYY, DD.MM.YYYY oraz pustego ciągu', () => {
        expect(parsujDateZadania('14-12-2026')).toBe('2026-12-14');
        expect(parsujDateZadania('14.12.2026')).toBe('2026-12-14');
        expect(parsujDateZadania('2026-12-14')).toBe('2026-12-14');
        expect(parsujDateZadania('   ')).toBeNull();
    });

    it('blokuje zapis i nie wysyła POST, gdy nazwa zadania jest pusta', async () => {
        const fetchMock = vi.fn(); // fejkowy fetch

        const wynik = await utworzZadanieRequest({
            nazwaZadania: '   ',
            dataZadania: '14-12-2026',
            idUzytkownika: 1,
            fetchFn: fetchMock,
        });

        expect(wynik).toEqual({
            ok: false,
            komunikat: 'Wpisz nazwę zadania!',
        });
        expect(fetchMock).not.toHaveBeenCalled(); // brak strzału do API
    });

    it('wysyła poprawne żądanie POST /api/zadania po podaniu nazwy i daty', async () => {
        const fetchMock = vi.fn().mockResolvedValue({ ok: true }); // udajemy sukces z backendu

        const wynik = await utworzZadanieRequest({
            nazwaZadania: '  Wynieść śmieci  ',
            dataZadania: '14-12-2026',
            idUzytkownika: 2,
            apiUrl: 'http://localhost:5000',
            fetchFn: fetchMock,
        });

        expect(wynik).toEqual({
            ok: true,
            komunikat: '',
            payload: {
                nazwa_zadania: 'Wynieść śmieci', // przycięte spacje
                data_zadania: '2026-12-14',
                czy_w_kalendarzu: false,
                id_uzytkownika: 2,
            },
        });
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock).toHaveBeenCalledWith(
            'http://localhost:5000/api/zadania',
            expect.objectContaining({
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nazwa_zadania: 'Wynieść śmieci',
                    data_zadania: '2026-12-14',
                    czy_w_kalendarzu: false,
                    id_uzytkownika: 2,
                }),
            })
        );
    });
});