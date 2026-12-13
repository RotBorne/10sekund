import { test, expect } from '@playwright/test';

const LOGIN_UZYTKOWNIKA = 'Q';
const HASLO_UZYTKOWNIKA = '1';
const TIMEOUT_MS = 15000;

test.describe('UAT — Dodawanie obowiązku z rotacją w zakładce Zadania', () => {
    test('zalogowany użytkownik przechodzi do Zadań, dodaje obowiązek i widzi go na liście', async ({
        page,
    }) => {
        test.setTimeout(30000);

        const nazwaBazowa = `Odkurzanie${Date.now()}`;

        const poleLogin = page.getByPlaceholder('Wpisz login').last();
        const poleHaslo = page.getByPlaceholder('Wpisz hasło').last();

        // 1. Logowanie istniejącego użytkownika
        await page.goto('/');
        await poleLogin.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
        await poleLogin.fill(LOGIN_UZYTKOWNIKA);
        await poleHaslo.fill(HASLO_UZYTKOWNIKA);
        await page.getByText('Zaloguj się', { exact: true }).last().click();

        // 2. Przejście do zakładki ZADANIA
        const zakladkaZadania = page.getByText(/^zadania$/i).first();
        await expect(zakladkaZadania).toBeVisible({ timeout: TIMEOUT_MS });
        await zakladkaZadania.click();

        // 3. Otwarcie modala "+ DODAJ OBOWIĄZEK", uzupełnienie danych i zapisanie obowiązku
        const dodajObowiazekBtn = page
            .getByText(/\+\s*dodaj obowiązek/i)
            .filter({ visible: true })
            .first();
        await dodajObowiazekBtn.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
        await dodajObowiazekBtn.click();

        const dialog = page.getByRole('dialog').filter({ visible: true }).first();
        await dialog.waitFor({ state: 'visible', timeout: TIMEOUT_MS });

        await dialog.getByPlaceholder('np. Odkurzanie, Podlewanie, Śmieci').fill(nazwaBazowa);
        await dialog.getByText(/^śr$/i).first().click();

        const uczestnik = dialog.getByRole('checkbox').first();
        if (await uczestnik.count()) {
            await uczestnik.check();
        } else {
            await dialog.getByText(new RegExp(`^${LOGIN_UZYTKOWNIKA}$`)).first().click();
        }

        await expect(dialog.getByText('Wybierz co najmniej jedną osobę!')).toBeHidden({
            timeout: TIMEOUT_MS,
        });

        await dialog
            .getByRole('button', { name: /zapisz obowiązek/i })
            .or(dialog.getByText(/zapisz obowiązek/i))
            .first()
            .click();

        await expect(dialog).toBeHidden({ timeout: TIMEOUT_MS });

        // 4. Weryfikacja, że nowy obowiązek pojawił się na liście
        await expect(
            page.getByText(new RegExp(nazwaBazowa, 'i')).filter({ visible: true }).first()
        ).toBeVisible({ timeout: TIMEOUT_MS });
    });

    test('próba zapisania obowiązku bez nazwy wyświetla komunikat błędu', async ({ page }) => {
        test.setTimeout(30000);

        const poleLogin = page.getByPlaceholder('Wpisz login').last();
        const poleHaslo = page.getByPlaceholder('Wpisz hasło').last();

        // 1. Logowanie istniejącego użytkownika
        await page.goto('/');
        await poleLogin.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
        await poleLogin.fill(LOGIN_UZYTKOWNIKA);
        await poleHaslo.fill(HASLO_UZYTKOWNIKA);
        await page.getByText('Zaloguj się', { exact: true }).last().click();

        // 2. Przejście do zakładki ZADANIA
        const zakladkaZadania = page.getByText(/^zadania$/i).first();
        await expect(zakladkaZadania).toBeVisible({ timeout: TIMEOUT_MS });
        await zakladkaZadania.click();

        // 3. Otwarcie modala i kliknięcie "Zapisz obowiązek" przy pustej nazwie
        const dodajObowiazekBtn = page
            .getByText(/\+\s*dodaj obowiązek/i)
            .filter({ visible: true })
            .first();
        await dodajObowiazekBtn.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
        await dodajObowiazekBtn.click();

        const zapiszBtn = page.getByText(/zapisz obowiązek/i).filter({ visible: true }).first();
        await zapiszBtn.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
        await zapiszBtn.click();

        // 4. Weryfikacja komunikatu błędu
        await expect(
            page.getByText('Wpisz nazwę zadania!').filter({ visible: true }).first()
        ).toBeVisible({ timeout: TIMEOUT_MS });
    });
});