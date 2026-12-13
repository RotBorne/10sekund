import { test, expect } from '@playwright/test';

const LOGIN_UZYTKOWNIKA = 'Q';
const HASLO_UZYTKOWNIKA = '1';

test.describe('UAT — Dodawanie obowiązku z rotacją w zakładce Zadania', () => {
    test('zalogowany użytkownik przechodzi do Zadań, dodaje obowiązek i widzi go na liście', async ({
        page,
    }) => {
        const nazwaBazowa = `Odkurzanie${Date.now()}`;
        const nazwaWielkimi = nazwaBazowa.toUpperCase();

        const poleLogin = page.getByPlaceholder('Wpisz login').filter({ visible: true }).last();
        const poleHaslo = page.getByPlaceholder('Wpisz hasło').filter({ visible: true }).last();

        // 1. Logowanie istniejącego użytkownika
        await page.goto('/');
        await poleLogin.waitFor({ state: 'visible', timeout: 10000 });
        await poleLogin.fill(LOGIN_UZYTKOWNIKA);
        await poleHaslo.fill(HASLO_UZYTKOWNIKA);
        await page.getByText('Zaloguj się', { exact: true }).filter({ visible: true }).last().click();

        // 2. Przejście do zakładki ZADANIA
        const zakladkaZadania = page.getByText(/^zadania$/i).filter({ visible: true }).first();
        await expect(zakladkaZadania).toBeVisible({ timeout: 10000 });
        await zakladkaZadania.click();

        // 3. Otwarcie modala "+ DODAJ OBOWIĄZEK", wpisanie nazwy i zapisanie obowiązku
        const dodajObowiazekBtn = page
            .getByText(/\+\s*dodaj obowiązek/i)
            .filter({ visible: true })
            .last();
        await dodajObowiazekBtn.waitFor({ state: 'visible', timeout: 10000 });
        await dodajObowiazekBtn.click();

        const inputNazwa = page
            .getByPlaceholder('np. Odkurzanie, Podlewanie, Śmieci')
            .filter({ visible: true })
            .last();
        await inputNazwa.waitFor({ state: 'visible', timeout: 10000 });
        await inputNazwa.fill(nazwaBazowa);

        await page.getByText(/^śr$/i).filter({ visible: true }).last().click();
        await page.getByText(/zapisz obowiązek/i).filter({ visible: true }).last().click();

        // 4. Weryfikacja, że nowy obowiązek pojawił się na liście
        await expect(
            page.getByText(nazwaWielkimi, { exact: true }).filter({ visible: true }).last()
        ).toBeVisible({ timeout: 10000 });
    });

    test('próba zapisania obowiązku bez nazwy wyświetla komunikat błędu', async ({ page }) => {
        const poleLogin = page.getByPlaceholder('Wpisz login').filter({ visible: true }).last();
        const poleHaslo = page.getByPlaceholder('Wpisz hasło').filter({ visible: true }).last();

        // 1. Logowanie istniejącego użytkownika
        await page.goto('/');
        await poleLogin.waitFor({ state: 'visible', timeout: 10000 });
        await poleLogin.fill(LOGIN_UZYTKOWNIKA);
        await poleHaslo.fill(HASLO_UZYTKOWNIKA);
        await page.getByText('Zaloguj się', { exact: true }).filter({ visible: true }).last().click();

        // 2. Przejście do zakładki ZADANIA
        const zakladkaZadania = page.getByText(/^zadania$/i).filter({ visible: true }).first();
        await expect(zakladkaZadania).toBeVisible({ timeout: 10000 });
        await zakladkaZadania.click();

        // 3. Otwarcie modala i kliknięcie "Zapisz obowiązek" przy pustej nazwie
        const dodajObowiazekBtn = page
            .getByText(/\+\s*dodaj obowiązek/i)
            .filter({ visible: true })
            .last();
        await dodajObowiazekBtn.waitFor({ state: 'visible', timeout: 10000 });
        await dodajObowiazekBtn.click();

        const zapiszBtn = page.getByText(/zapisz obowiązek/i).filter({ visible: true }).last();
        await zapiszBtn.waitFor({ state: 'visible', timeout: 10000 });
        await zapiszBtn.click();

        // 4. Weryfikacja komunikatu błędu
        await expect(
            page.getByText('Wpisz nazwę zadania!').filter({ visible: true }).last()
        ).toBeVisible({ timeout: 10000 });
    });
});