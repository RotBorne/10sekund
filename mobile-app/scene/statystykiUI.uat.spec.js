import { test, expect } from '@playwright/test';

const LOGIN_UZYTKOWNIKA = 'Q';
const HASLO_UZYTKOWNIKA = '1';
const TIMEOUT_MS = 15000;

test.describe('2. Statystyki wkładu użytkownika — automatyczny test akceptacyjny UAT', () => {
    test('zalogowany użytkownik przechodzi do Statystyk, zmienia okres i widzi procentowy wkład mieszkańców', async ({
        page,
    }) => {
        test.setTimeout(30000);

        const poleLogin = page.getByPlaceholder('Wpisz login').last();
        const poleHaslo = page.getByPlaceholder('Wpisz hasło').last();

        // 1. Logowanie istniejącego użytkownika
        await page.goto('/');
        await poleLogin.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
        await poleLogin.fill(LOGIN_UZYTKOWNIKA);
        await poleHaslo.fill(HASLO_UZYTKOWNIKA);
        await page.getByText('Zaloguj się', { exact: true }).last().click();

        // 2. Przejście do zakładki STATYSTYKI
        const zakladkaStatystyki = page.getByText(/^statystyki$/i).filter({ visible: true }).first();
        await expect(zakladkaStatystyki).toBeVisible({ timeout: TIMEOUT_MS });
        await zakladkaStatystyki.click();

        // 3. Weryfikacja widoku podsumowania ogólnego
        await expect(
            page.getByText('Wszystkie zadania w domu').filter({ visible: true }).first()
        ).toBeVisible({ timeout: TIMEOUT_MS });
        await expect(
            page.getByText(/wykonano łącznie/i).filter({ visible: true }).first()
        ).toBeVisible({ timeout: TIMEOUT_MS });

        // 4. Przełączenie okresu na "Całość" i sprawdzenie aktualizacji
        const filtrCalosc = page.getByText(/^całość$/i).filter({ visible: true }).first();
        await filtrCalosc.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
        await filtrCalosc.click();

        await expect(
            page.getByText('Wszystkie zadania w domu').filter({ visible: true }).first()
        ).toBeVisible({ timeout: TIMEOUT_MS });

        // 5. Powrót na "Ostatni miesiąc" i sprawdzenie procentowego wkładu (%)
        const filtrOstatniMiesiac = page
            .getByText(/^ostatni miesiąc$/i)
            .filter({ visible: true })
            .first();
        await filtrOstatniMiesiac.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
        await filtrOstatniMiesiac.click();

        await expect(
            page.getByText(/%/).filter({ visible: true }).first()
        ).toBeVisible({ timeout: TIMEOUT_MS });
    });
});