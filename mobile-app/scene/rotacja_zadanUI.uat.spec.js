import { test, expect } from '@playwright/test';

const LOGIN_UZYTKOWNIKA = 'Q';
const HASLO_UZYTKOWNIKA = '1';
const TIMEOUT_MS = 15000;

async function zaloguj(page) {
    const poleLogin = page.getByPlaceholder('Wpisz login').last();
    const poleHaslo = page.getByPlaceholder('Wpisz hasło').last();

    await page.goto('/');
    await poleLogin.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
    await poleLogin.fill(LOGIN_UZYTKOWNIKA);
    await poleHaslo.fill(HASLO_UZYTKOWNIKA);
    await page.getByText('Zaloguj się', { exact: true }).last().click();
}

async function przejdzDoZakladki(page, nazwaZakladkiRegex) {
    const zakladka = page.getByText(nazwaZakladkiRegex).filter({ visible: true }).first();
    await expect(zakladka).toBeVisible({ timeout: TIMEOUT_MS });
    await zakladka.click();
}

async function zaznaczUczestnikowWModalu(dialog) {
    const checkboxy = dialog.getByRole('checkbox');
    const liczbaCheckboxow = await checkboxy.count();

    if (liczbaCheckboxow > 0) {
        for (let i = 0; i < liczbaCheckboxow; i++) {
            const cb = checkboxy.nth(i);
            if (!(await cb.isChecked())) {
                await cb.check();
            }
        }
    } else {
        await dialog.getByText(new RegExp(`^${LOGIN_UZYTKOWNIKA}$`)).first().click();
    }

    await expect(dialog.getByText('Wybierz co najmniej jedną osobę!')).toBeHidden({
        timeout: TIMEOUT_MS,
    });
}

test.describe('UAT — 5. Cotygodniowa rotacja obowiązków (Zadania -> Kalendarz)', () => {
    test('1. Dodanie obowiązku cyklicznego co poniedziałek i weryfikacja w Kalendarzu w kolejnym tygodniu', async ({
        page,
    }) => {
        test.setTimeout(45000);

        const nazwaZadania = `ROTACJAPON${Date.now()}`;

        // 1. Logowanie i wejście w Zadania
        await zaloguj(page);
        await przejdzDoZakladki(page, /^zadania$/i);

        // 2. Otwarcie modala "+ DODAJ OBOWIĄZEK"
        const dodajBtn = page
            .getByText(/\+\s*dodaj obowiązek/i)
            .filter({ visible: true })
            .first();
        await dodajBtn.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
        await dodajBtn.click();

        const dialog = page.getByRole('dialog').filter({ visible: true }).first();
        await dialog.waitFor({ state: 'visible', timeout: TIMEOUT_MS });

        // Wpisanie nazwy, tryb DNI TYGODNIA -> PON (domyślnie aktywny, klikamy dla pewności tylko jeśli nieaktywny)
        await dialog.getByPlaceholder('np. Odkurzanie, Podlewanie, Śmieci').fill(nazwaZadania);
        await dialog.getByText('DNI TYGODNIA', { exact: true }).click();
        await zaznaczUczestnikowWModalu(dialog);

        // Zapisz obowiązek
        await dialog.getByText('Zapisz obowiązek', { exact: true }).click();
        await expect(dialog).toBeHidden({ timeout: TIMEOUT_MS });

        // Potwierdzenie na liście w Zadaniach
        await expect(
            page.getByText(new RegExp(nazwaZadania, 'i')).filter({ visible: true }).first()
        ).toBeVisible({ timeout: TIMEOUT_MS });

        // 3. Przejście do Kalendarza i zmiana tygodnia na następny ("▶")
        await przejdzDoZakladki(page, /^kalendarz$/i);

        const zakresRegex = /\d{2}\.\d{2}\s*[–-]\s*\d{2}\.\d{2}/;
        const zakresLocator = page.getByText(zakresRegex).filter({ visible: true }).first();
        await expect(zakresLocator).toBeVisible({ timeout: TIMEOUT_MS });
        const zakresBiezacy = (await zakresLocator.innerText()).trim();

        await page.getByText('▶').filter({ visible: true }).first().click();

        await expect(page.getByText(zakresRegex).filter({ visible: true }).first()).not.toHaveText(
            zakresBiezacy,
            { timeout: TIMEOUT_MS }
        );

        // 4. Weryfikacja, że obowiązek poniedziałkowy wygenerował się na kolejny tydzień
        await expect(
            page.getByText(new RegExp(nazwaZadania, 'i')).filter({ visible: true }).first()
        ).toBeVisible({ timeout: TIMEOUT_MS });
    });

    test('2. Dodanie obowiązku cyklicznego co 3 dni i weryfikacja rotacji w Kalendarzu po zmianie tygodnia', async ({
        page,
    }) => {
        test.setTimeout(45000);

        const nazwaZadania = `ROTACJA3DNI${Date.now()}`;

        // 1. Logowanie i wejście w Zadania
        await zaloguj(page);
        await przejdzDoZakladki(page, /^zadania$/i);

        // 2. Otwarcie modala "+ DODAJ OBOWIĄZEK"
        const dodajBtn = page
            .getByText(/\+\s*dodaj obowiązek/i)
            .filter({ visible: true })
            .first();
        await dodajBtn.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
        await dodajBtn.click();

        const dialog = page.getByRole('dialog').filter({ visible: true }).first();
        await dialog.waitFor({ state: 'visible', timeout: TIMEOUT_MS });

        // Nazwa i przełączenie powtarzalności na "CO ILE..."
        await dialog.getByPlaceholder('np. Odkurzanie, Podlewanie, Śmieci').fill(nazwaZadania);
        await dialog.getByText('CO ILE...', { exact: true }).click();

        // Wpisanie interwału "3" oraz wybór jednostki "dni" z DropDownPicker (domyślnie ustawiony na "tygodnie")
        const inputLiczba = dialog.getByPlaceholder('1');
        await inputLiczba.waitFor({ state: 'visible', timeout: TIMEOUT_MS });
        await inputLiczba.fill('3');

        await dialog.getByText('tygodnie', { exact: true }).click();
        await dialog.getByText('dni', { exact: true }).last().click();

        await zaznaczUczestnikowWModalu(dialog);

        // Zapisz obowiązek
        await dialog.getByText('Zapisz obowiązek', { exact: true }).click();
        await expect(dialog).toBeHidden({ timeout: TIMEOUT_MS });

        // Potwierdzenie na liście w Zadaniach
        await expect(
            page.getByText(new RegExp(nazwaZadania, 'i')).filter({ visible: true }).first()
        ).toBeVisible({ timeout: TIMEOUT_MS });

        // 3. Przejście do Kalendarza i zmiana tygodnia na następny ("▶")
        await przejdzDoZakladki(page, /^kalendarz$/i);

        const zakresRegex = /\d{2}\.\d{2}\s*[–-]\s*\d{2}\.\d{2}/;
        const zakresLocator = page.getByText(zakresRegex).filter({ visible: true }).first();
        await expect(zakresLocator).toBeVisible({ timeout: TIMEOUT_MS });
        const zakresBiezacy = (await zakresLocator.innerText()).trim();

        await page.getByText('▶').filter({ visible: true }).first().click();

        await expect(page.getByText(zakresRegex).filter({ visible: true }).first()).not.toHaveText(
            zakresBiezacy,
            { timeout: TIMEOUT_MS }
        );

        // 4. Weryfikacja, że zadanie co 3 dni pojawia się w grafiku kolejnego tygodnia
        await expect(
            page.getByText(new RegExp(nazwaZadania, 'i')).filter({ visible: true }).first()
        ).toBeVisible({ timeout: TIMEOUT_MS });
    });
});