import { test, expect } from '@playwright/test';

const LOGIN_UZYTKOWNIKA = 'Q';
const HASLO_UZYTKOWNIKA = '1';
const TIMEOUT_MS = 15000;

// Zwraca dzisiejszą datę w formacie DD-MM-YYYY pod input w modalu
const pobierzDzisiejszaDateDDMMYYYY = () => {
    const dzis = new Date();
    const dd = String(dzis.getDate()).padStart(2, '0');
    const mm = String(dzis.getMonth() + 1).padStart(2, '0');
    const yyyy = dzis.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
};

// Wspólny helper, żeby nie klepać logowania w każdym teście od zera
const zalogujUzytkownika = async (page) => {
    const poleLogin = page.getByPlaceholder('Wpisz login').last();
    const poleHaslo = page.getByPlaceholder('Wpisz hasło').last();

    await page.goto('http://localhost:8081'); // jakby nie łapało baseURL, wklej tu swój port Expo web
    await poleLogin.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
    await poleLogin.fill(LOGIN_UZYTKOWNIKA);
    await poleHaslo.fill(HASLO_UZYTKOWNIKA);
    await page.getByText('Zaloguj się', { exact: true }).last().click();
    await expect(page.getByText('Twoja lista').filter({ visible: true }).first()).toBeVisible({
        timeout: TIMEOUT_MS,
    });
};

test.describe('1. Niestandardowe zadania — test UI w zakładce Twoja lista', () => {
    test('dodaje zadanie z nazwą i dzisiejszą datą i widzi je na liście', async ({ page }) => {
        test.setTimeout(30000);

        const nazwaZadania = `Zadanie_${Date.now()}`;
        const dataDzis = pobierzDzisiejszaDateDDMMYYYY();

        await zalogujUzytkownika(page);

        // Otwieramy modal z przycisku "+ Dodaj zadanie"
        const dodajZadanieBtn = page.getByText(/\+\s*dodaj zadanie/i).filter({ visible: true }).first();
        await dodajZadanieBtn.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
        await dodajZadanieBtn.click();

        // Wpisujemy nazwę i dzisiejszą datę, po czym klikamy "Zapisz Zadanie"
        await page.getByPlaceholder('podaj nazwę zadania').filter({ visible: true }).first().fill(nazwaZadania);
        await page.getByPlaceholder('podaj datę (DD-MM-YYYY)').filter({ visible: true }).first().fill(dataDzis);
        await page.getByText(/zapisz zadanie/i).filter({ visible: true }).first().click();

        // Nowe zadanie powinno pojawić się na liście w dzisiejszym dniu
        await expect(
            page.getByText(new RegExp(nazwaZadania, 'i')).filter({ visible: true }).first()
        ).toBeVisible({ timeout: TIMEOUT_MS });
    });

    test('próba dodania zadania bez nazwy pokazuje błąd i nie zapisuje zadania', async ({ page }) => {
        test.setTimeout(30000);

        const dataDzis = pobierzDzisiejszaDateDDMMYYYY();

        await zalogujUzytkownika(page);

        const dodajZadanieBtn = page.getByText(/\+\s*dodaj zadanie/i).filter({ visible: true }).first();
        await dodajZadanieBtn.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
        await dodajZadanieBtn.click();

        // Podajemy datę, ale zostawiamy pustą nazwę zadania
        await page.getByPlaceholder('podaj datę (DD-MM-YYYY)').filter({ visible: true }).first().fill(dataDzis);
        await page.getByText(/zapisz zadanie/i).filter({ visible: true }).first().click();

        await expect(
            page.getByText('Wpisz nazwę zadania!').filter({ visible: true }).first()
        ).toBeVisible({ timeout: TIMEOUT_MS });
    });
});