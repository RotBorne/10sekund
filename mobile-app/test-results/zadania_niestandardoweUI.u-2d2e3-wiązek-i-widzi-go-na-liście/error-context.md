# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: zadania_niestandardoweUI.uat.spec.js >> UAT — Dodawanie obowiązku z rotacją w zakładce Zadania >> zalogowany użytkownik przechodzi do Zadań, dodaje obowiązek i widzi go na liście
- Location: scene\zadania_niestandardoweUI.uat.spec.js:7:5

# Error details

```
TimeoutError: locator.waitFor: Timeout 10000ms exceeded.
Call log:
  - waiting for getByPlaceholder('np. Odkurzanie, Podlewanie, Śmieci').visible().last() to be visible

```

# Page snapshot

```yaml
- generic [ref=e7]:
  - generic [ref=e8]:
    - generic [ref=e10]:
      - generic [ref=e11] [cursor=pointer]: twoja lista
      - generic [ref=e13] [cursor=pointer]: kalendarz
      - generic [ref=e15] [cursor=pointer]: zadania
      - generic [ref=e17] [cursor=pointer]: lista zakupów
      - generic [ref=e19] [cursor=pointer]: statystyki
      - generic [ref=e21] [cursor=pointer]: ustawienia
    - generic [ref=e23]: Co Kto?
  - generic [ref=e25]:
    - generic [ref=e26]:
      - generic [ref=e27]:
        - generic [ref=e28]: ZADANIA
        - generic [ref=e29]: RODZINA
      - generic [ref=e30] [cursor=pointer]: + DODAJ OBOWIĄZEK
    - generic [ref=e33]:
      - generic [ref=e34]: Brak zdefiniowanych obowiązków.
      - generic [ref=e35]: Kliknij „+ DODAJ OBOWIĄZEK”, aby utworzyć zadanie z rotacją domowników!
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | 
  3  | const LOGIN_UZYTKOWNIKA = 'Q';
  4  | const HASLO_UZYTKOWNIKA = '1';
  5  | 
  6  | test.describe('UAT — Dodawanie obowiązku z rotacją w zakładce Zadania', () => {
  7  |     test('zalogowany użytkownik przechodzi do Zadań, dodaje obowiązek i widzi go na liście', async ({
  8  |         page,
  9  |     }) => {
  10 |         const nazwaBazowa = `Odkurzanie${Date.now()}`;
  11 |         const nazwaWielkimi = nazwaBazowa.toUpperCase();
  12 | 
  13 |         const poleLogin = page.getByPlaceholder('Wpisz login').filter({ visible: true }).last();
  14 |         const poleHaslo = page.getByPlaceholder('Wpisz hasło').filter({ visible: true }).last();
  15 | 
  16 |         // 1. Logowanie istniejącego użytkownika
  17 |         await page.goto('/');
  18 |         await poleLogin.waitFor({ state: 'visible', timeout: 10000 });
  19 |         await poleLogin.fill(LOGIN_UZYTKOWNIKA);
  20 |         await poleHaslo.fill(HASLO_UZYTKOWNIKA);
  21 |         await page.getByText('Zaloguj się', { exact: true }).filter({ visible: true }).last().click();
  22 | 
  23 |         // 2. Przejście do zakładki ZADANIA
  24 |         const zakladkaZadania = page.getByText(/^zadania$/i).filter({ visible: true }).first();
  25 |         await expect(zakladkaZadania).toBeVisible({ timeout: 10000 });
  26 |         await zakladkaZadania.click();
  27 | 
  28 |         // 3. Otwarcie modala "+ DODAJ OBOWIĄZEK", wpisanie nazwy i zapisanie obowiązku
  29 |         const dodajObowiazekBtn = page
  30 |             .getByText(/\+\s*dodaj obowiązek/i)
  31 |             .filter({ visible: true })
  32 |             .last();
  33 |         await dodajObowiazekBtn.waitFor({ state: 'visible', timeout: 10000 });
  34 |         await dodajObowiazekBtn.click();
  35 | 
  36 |         const inputNazwa = page
  37 |             .getByPlaceholder('np. Odkurzanie, Podlewanie, Śmieci')
  38 |             .filter({ visible: true })
  39 |             .last();
> 40 |         await inputNazwa.waitFor({ state: 'visible', timeout: 10000 });
     |                          ^ TimeoutError: locator.waitFor: Timeout 10000ms exceeded.
  41 |         await inputNazwa.fill(nazwaBazowa);
  42 | 
  43 |         await page.getByText(/^śr$/i).filter({ visible: true }).last().click();
  44 |         await page.getByText(/zapisz obowiązek/i).filter({ visible: true }).last().click();
  45 | 
  46 |         // 4. Weryfikacja, że nowy obowiązek pojawił się na liście
  47 |         await expect(
  48 |             page.getByText(nazwaWielkimi, { exact: true }).filter({ visible: true }).last()
  49 |         ).toBeVisible({ timeout: 10000 });
  50 |     });
  51 | 
  52 |     test('próba zapisania obowiązku bez nazwy wyświetla komunikat błędu', async ({ page }) => {
  53 |         const poleLogin = page.getByPlaceholder('Wpisz login').filter({ visible: true }).last();
  54 |         const poleHaslo = page.getByPlaceholder('Wpisz hasło').filter({ visible: true }).last();
  55 | 
  56 |         // 1. Logowanie istniejącego użytkownika
  57 |         await page.goto('/');
  58 |         await poleLogin.waitFor({ state: 'visible', timeout: 10000 });
  59 |         await poleLogin.fill(LOGIN_UZYTKOWNIKA);
  60 |         await poleHaslo.fill(HASLO_UZYTKOWNIKA);
  61 |         await page.getByText('Zaloguj się', { exact: true }).filter({ visible: true }).last().click();
  62 | 
  63 |         // 2. Przejście do zakładki ZADANIA
  64 |         const zakladkaZadania = page.getByText(/^zadania$/i).filter({ visible: true }).first();
  65 |         await expect(zakladkaZadania).toBeVisible({ timeout: 10000 });
  66 |         await zakladkaZadania.click();
  67 | 
  68 |         // 3. Otwarcie modala i kliknięcie "Zapisz obowiązek" przy pustej nazwie
  69 |         const dodajObowiazekBtn = page
  70 |             .getByText(/\+\s*dodaj obowiązek/i)
  71 |             .filter({ visible: true })
  72 |             .last();
  73 |         await dodajObowiazekBtn.waitFor({ state: 'visible', timeout: 10000 });
  74 |         await dodajObowiazekBtn.click();
  75 | 
  76 |         const zapiszBtn = page.getByText(/zapisz obowiązek/i).filter({ visible: true }).last();
  77 |         await zapiszBtn.waitFor({ state: 'visible', timeout: 10000 });
  78 |         await zapiszBtn.click();
  79 | 
  80 |         // 4. Weryfikacja komunikatu błędu
  81 |         await expect(
  82 |             page.getByText('Wpisz nazwę zadania!').filter({ visible: true }).last()
  83 |         ).toBeVisible({ timeout: 10000 });
  84 |     });
  85 | });
```