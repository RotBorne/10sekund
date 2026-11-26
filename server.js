import express from 'express';
import cors from 'cors';
import pkg from 'pg';

const app = express();

app.use(cors({ origin: '*' }));
app.use(express.json());

const pool = new pkg.Pool({
  user: 'postgres',
  host: 'localhost',
  database: '10sekund',
  password: '10sekund',
  port: 5432,
});

app.get('/', (req, res) => {
  res.send('Serwer aplikacji Co Kto? działa poprawnie!');
});

app.post('/api/rejestracja', async (req, res) => {
  const { login, haslo } = req.body;

  if (!login || !haslo) {
    return res.status(400).json({ error: 'Uzupełnij login i hasło!' });
  }

  try {
    const checkUser = await pool.query(
      'SELECT * FROM logowanie WHERE login = $1',
      [login]
    );

    if (checkUser.rows.length > 0) {
      return res.status(400).json({ error: 'Ten login jest już zajęty!' });
    }

    await pool.query(
      'INSERT INTO logowanie (login, haslo) VALUES ($1, $2)',
      [login, haslo]
    );

    try {
      await pool.query(
        'INSERT INTO uzytkownicy (login, typ_mieszkanca, czy_na_wyjezdzie) VALUES ($1, $2, $3)',
        [login, 'czlonek', false]
      );
    } catch (userErr) {
      console.error('Błąd w uzytkownicy:', userErr.message);
    }

    res.json({ message: 'Zarejestrowano pomyślnie!' });
  } catch (err) {
    console.error('BŁĄD REJESTRACJI:', err.message);
    res.status(500).json({ error: 'Błąd bazy danych podczas rejestracji' });
  }
});

app.post('/api/logowanie', async (req, res) => {
  const { login, haslo } = req.body;

  try {
    const result = await pool.query(
      `SELECT l.*, u.id_uzytkownika, u.id_rodziny, u.typ_mieszkanca 
       FROM logowanie l
       LEFT JOIN uzytkownicy u ON l.login = u.login
       WHERE l.login = $1 AND l.haslo = $2`,
      [login, haslo]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Nieprawidłowy login lub hasło!' });
    }

    let user = result.rows[0];

    // Zabezpieczenie: jeśli w tabeli uzytkownicy brak rekordu dla tego loginu, dodajemy go
    if (!user.id_uzytkownika) {
      try {
        const newUser = await pool.query(
          'INSERT INTO uzytkownicy (login, typ_mieszkanca, czy_na_wyjezdzie) VALUES ($1, $2, $3) RETURNING id_uzytkownika',
          [login, 'czlonek', false]
        );
        user.id_uzytkownika = newUser.rows[0].id_uzytkownika;
        user.typ_mieszkanca = 'czlonek';
      } catch (insertErr) {
        console.error('Błąd tworzenia rekordu w uzytkownicy:', insertErr.message);
      }
    }

    res.json({ message: 'Zalogowano pomyślnie!', user });
  } catch (err) {
    console.error('Błąd logowania:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas logowania' });
  }
});

// Pobranie informacji o rodzinie po kodzie (rozpoznanie typu rodziny)
app.get('/api/rodzina/:kod_rodziny', async (req, res) => {
  const { kod_rodziny } = req.params;

  try {
    const result = await pool.query(
      'SELECT id_rodziny, kod_rodziny, nazwa_rodziny, typ_rodziny FROM rodzina WHERE kod_rodziny = $1',
      [String(kod_rodziny).trim()]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Taka rodzina nie istnieje!' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Błąd wyszukiwania rodziny:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas wyszukiwania rodziny' });
  }
});

app.post('/api/nowa-rodzina', async (req, res) => {
  const { login, nazwa_rodziny, kod_rodziny } = req.body;

  if (!kod_rodziny) {
    return res.status(400).json({ error: 'Brak kodu rodziny!' });
  }

  try {
    const checkFamily = await pool.query(
      'SELECT * FROM rodzina WHERE kod_rodziny = $1',
      [String(kod_rodziny)]
    );

    if (checkFamily.rows.length > 0) {
      return res.status(400).json({ error: 'Ten kod rodziny jest już zajęty!' });
    }

    const typRodziny = nazwa_rodziny || 'rodzina';
    const nowaRodzina = await pool.query(
      'INSERT INTO rodzina (kod_rodziny, nazwa_rodziny, typ_rodziny) VALUES ($1, $2, $3) RETURNING id_rodziny',
      [String(kod_rodziny), typRodziny, typRodziny]
    );
    const noweIdRodziny = nowaRodzina.rows[0].id_rodziny;

    if (login && String(login).trim() !== '') {
      await pool.query(
        'UPDATE logowanie SET kod_rodziny = $1 WHERE login = $2',
        [String(kod_rodziny), login]
      );

      // Twórca rodziny zawsze automatycznie staje się administratorem ('admin')
      await pool.query(
        'UPDATE uzytkownicy SET typ_mieszkanca = $1, id_rodziny = $2 WHERE login = $3',
        ['admin', noweIdRodziny, login]
      );
    }

    res.json({ message: 'Pomyślnie utworzono nową rodzinę!', id_rodziny: noweIdRodziny, kod_rodziny: String(kod_rodziny) });
  } catch (err) {
    console.error('SZCZEGÓŁOWY BŁĄD SQL TWORZENIA RODZINY:', err.message);
    res.status(500).json({ error: 'Błąd bazy danych przy tworzeniu rodziny' });
  }
});

app.post('/api/dolacz-rodzina', async (req, res) => {
  const { login, kod_rodziny, rola } = req.body;

  if (!kod_rodziny) {
    return res.status(400).json({ error: 'Podaj kod rodziny!' });
  }

  try {
    const checkFamily = await pool.query(
      'SELECT * FROM rodzina WHERE kod_rodziny = $1',
      [String(kod_rodziny)]
    );

    if (checkFamily.rows.length === 0) {
      return res.status(404).json({ error: 'Taka rodzina nie istnieje!' });
    }

    const family = checkFamily.rows[0];
    const familyId = family.id_rodziny;
    const wybranaRola = rola || 'czlonek';

    if (login && String(login).trim() !== '') {
      await pool.query(
        'UPDATE logowanie SET kod_rodziny = $1 WHERE login = $2',
        [String(kod_rodziny), login]
      );

      await pool.query(
        'UPDATE uzytkownicy SET typ_mieszkanca = $1, id_rodziny = $2 WHERE login = $3',
        [wybranaRola, familyId, login]
      );
    }

    res.json({ message: 'Dołączono do rodziny!', rodzina: family, rola: wybranaRola });
  } catch (err) {
    console.error('Błąd dołączania:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas dołączania' });
  }
});

//pobranie id użytkownika do zadania 
app.get('/api/zadania/:id_uzytkownika', async (req, res) => {
  const { id_uzytkownika } = req.params;
  try {
    const result = await pool.query(
      `SELECT id_zadania, nazwa_zadania, czas_powtarzania, id_uzytkownika, czy_wykonane, czy_w_kalendarzu, TO_CHAR(data_zadania, 'YYYY-MM-DD') AS data_zadania 
       FROM lista_obowiazkow 
       WHERE id_uzytkownika = $1 
       ORDER BY data_zadania ASC NULLS LAST, id_zadania ASC`,
      [id_uzytkownika]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Błąd pobierania zadań:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas pobierania zadań' });
  }
});

//nowe zadanie
app.post('/api/zadania', async (req, res) => {
  const { nazwa_zadania, data_zadania, czy_w_kalendarzu, id_uzytkownika } = req.body;

  if (!nazwa_zadania || !id_uzytkownika) {
    return res.status(400).json({ error: 'Nazwa zadania i użytkownik są wymagane!' });
  }

  const sformatowanaData = (data_zadania && String(data_zadania).trim() !== '') 
    ? String(data_zadania).trim() 
    : null;
  try {
    const result = await pool.query(
      `INSERT INTO lista_obowiazkow 
         (nazwa_zadania, data_zadania, czy_w_kalendarzu, id_uzytkownika, czy_wykonane) 
       VALUES ($1, $2, $3, $4, false) 
       RETURNING 
         id_zadania, 
         nazwa_zadania, 
         czas_powtarzania, 
         id_uzytkownika, 
         czy_wykonane, 
         czy_w_kalendarzu, 
         TO_CHAR(data_zadania, 'YYYY-MM-DD') AS data_zadania`,
      [nazwa_zadania.trim(), sformatowanaData, Boolean(czy_w_kalendarzu), id_uzytkownika]
    );

    res.json({ message: 'Dodano zadanie pomyślnie!', zadanie: result.rows[0] });
  } catch (err) {
    console.error('Błąd dodawania zadania:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas dodawania zadania' });
  }
});

//zmiana statusu lub widoczności zadania w kalendarzu
app.patch('/api/zadania/:id_zadania', async (req, res) => {
  const { id_zadania } = req.params;
  const { czy_wykonane, czy_w_kalendarzu } = req.body;

  try {
    const checkTask = await pool.query('SELECT czas_powtarzania FROM lista_obowiazkow WHERE id_zadania = $1', [id_zadania]);
    const isRotacyjne = checkTask.rows.length > 0 && checkTask.rows[0].czas_powtarzania === 'rotacyjne';

    // Jeśli zadanie jest rotacyjne, nie można go ukryć ze wspólnego kalendarza
    const finalCzyWKalendarzu = isRotacyjne ? true : (czy_w_kalendarzu !== undefined ? czy_w_kalendarzu : null);

    await pool.query(
      `UPDATE lista_obowiazkow 
       SET czy_wykonane = COALESCE($1, czy_wykonane),
           czy_w_kalendarzu = COALESCE($2, czy_w_kalendarzu)
       WHERE id_zadania = $3`,
      [
        czy_wykonane !== undefined ? czy_wykonane : null,
        finalCzyWKalendarzu,
        id_zadania,
      ]
    );
    res.json({ message: 'Zaktualizowano zadanie!' });
  } catch (err) {
    console.error('Błąd aktualizacji zadania:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas aktualizacji zadania' });
  }
});

//usuwanie zadania (zarówno DELETE jak i POST jako fallback)
const usunZadanieHandler = async (req, res) => {
  const { id_zadania } = req.params;

  try {
    // Obowiązków rotacyjnych nie da się usunąć ze wspólnego kalendarza
    const checkTask = await pool.query('SELECT czas_powtarzania FROM lista_obowiazkow WHERE id_zadania = $1', [id_zadania]);
    if (checkTask.rows.length > 0 && checkTask.rows[0].czas_powtarzania === 'rotacyjne') {
      return res.status(400).json({ error: 'Obowiązków rotacyjnych nie można usunąć ze wspólnego kalendarza!' });
    }

    // Usunięcie powiązanych wpisów z tabeli czas_wykonania jeśli istnieją
    await pool.query('DELETE FROM czas_wykonania WHERE id_zadania = $1', [id_zadania]).catch(() => {});

    const result = await pool.query('DELETE FROM lista_obowiazkow WHERE id_zadania = $1', [id_zadania]);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Nie znaleziono takiego zadania w bazie!' });
    }

    res.json({ message: 'Zadanie zostało usunięte!', id_zadania });
  } catch (err) {
    console.error('Błąd usuwania zadania:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas usuwania zadania: ' + err.message });
  }
};

app.delete('/api/zadania/:id_zadania', usunZadanieHandler);
app.post('/api/zadania/:id_zadania/delete', usunZadanieHandler);

// Pobieranie zadań do wspolnego kalendarza
app.get('/api/zadania-kalendarz/:id_rodziny', async (req, res) => {
  const { id_rodziny } = req.params;
  try {
    const result = await pool.query(
      `SELECT 
         l.id_zadania, 
         l.nazwa_zadania, 
         l.czas_powtarzania, 
         l.id_uzytkownika, 
         l.czy_wykonane, 
         l.czy_w_kalendarzu, 
         TO_CHAR(l.data_zadania, 'YYYY-MM-DD') AS data_zadania,
         u.login 
       FROM lista_obowiazkow l
       JOIN uzytkownicy u ON l.id_uzytkownika = u.id_uzytkownika
       WHERE l.czy_w_kalendarzu = true AND u.id_rodziny = $1
       ORDER BY l.data_zadania ASC NULLS LAST, l.id_zadania ASC`,
       [id_rodziny]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Błąd pobierania zadań do kalendarza:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas pobierania zadań kalendarza' });
  }
});

// Tabela obowiązków cyklicznych
pool.query(`
  CREATE TABLE IF NOT EXISTS obowiazki (
    id_obowiazku SERIAL PRIMARY KEY,
    id_rodziny INT REFERENCES rodzina(id_rodziny) ON DELETE CASCADE,
    nazwa_obowiazku VARCHAR(255) NOT NULL,
    typ_powtarzania VARCHAR(50) NOT NULL,
    dni_tygodnia VARCHAR(255),
    co_ile_dni INT,
    uczestnicy INT[] DEFAULT '{}',
    data_utworzenia TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  UPDATE lista_obowiazkow SET czas_powtarzania = 'rotacyjne', czy_w_kalendarzu = true 
  WHERE nazwa_zadania IN (SELECT nazwa_obowiazku FROM obowiazki);
`).catch((err) => console.log('Tabela obowiazki gotowa:', err.message));

// Pobieranie pełnych danych użytkownika wraz z rodziną po loginie
app.get('/api/uzytkownik-pelne-dane/:login', async (req, res) => {
  const { login } = req.params;
  try {
    const result = await pool.query(
      `SELECT u.id_uzytkownika, u.id_rodziny, u.login, u.typ_mieszkanca, r.nazwa_rodziny, r.kod_rodziny 
       FROM uzytkownicy u 
       LEFT JOIN rodzina r ON u.id_rodziny = r.id_rodziny 
       WHERE u.login = $1`,
      [login]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono użytkownika' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Błąd pobierania danych użytkownika:', err.message);
    res.status(500).json({ error: 'Błąd serwera' });
  }
});

// Pobieranie członków danej rodziny
app.get('/api/rodzina/:id_rodziny/czlonkowie', async (req, res) => {
  const { id_rodziny } = req.params;
  try {
    const result = await pool.query(
      `SELECT id_uzytkownika, login, typ_mieszkanca 
       FROM uzytkownicy 
       WHERE id_rodziny = $1 
       ORDER BY login ASC`,
      [id_rodziny]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Błąd pobierania członków rodziny:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas pobierania członków' });
  }
});

// Pobieranie informacji o rodzinie po id_rodziny
app.get('/api/rodzina-info/:id_rodziny', async (req, res) => {
  const { id_rodziny } = req.params;
  try {
    const result = await pool.query(
      'SELECT id_rodziny, kod_rodziny, nazwa_rodziny, typ_rodziny FROM rodzina WHERE id_rodziny = $1',
      [id_rodziny]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono rodziny' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Błąd pobierania rodziny:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas pobierania rodziny' });
  }
});

// Pobieranie listy zdefiniowanych obowiązków rodziny
app.get('/api/obowiazki/:id_rodziny', async (req, res) => {
  const { id_rodziny } = req.params;
  try {
    const result = await pool.query(
      `SELECT * FROM obowiazki WHERE id_rodziny = $1 ORDER BY id_obowiazku ASC`,
      [id_rodziny]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Błąd pobierania obowiązków:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas pobierania obowiązków' });
  }
});

// Tworzenie nowego obowiązku wraz z rotacyjnym przydziałem w kalendarzu
app.post('/api/obowiazki', async (req, res) => {
  const { id_rodziny, nazwa_obowiazku, typ_powtarzania, dni_tygodnia, liczba, jednostka, data_rozpoczecia, co_ile_dni, uczestnicy } = req.body;

  if (!id_rodziny || !nazwa_obowiazku || !uczestnicy || uczestnicy.length === 0) {
    return res.status(400).json({ error: 'Podaj nazwę obowiązku i wybierz co najmniej jedną osobę!' });
  }

  try {
    const l = Math.max(1, parseInt(liczba || co_ile_dni, 10) || 1);
    const jed = jednostka || 'dni'; // 'dni' | 'tygodnie' | 'miesiace'
    let opisPowtarzania = '';
    if (typ_powtarzania === 'dni_tygodnia') {
      opisPowtarzania = dni_tygodnia || 'TYDZIEŃ';
    } else {
      if (jed === 'dni') {
        opisPowtarzania = l === 1 ? 'CODZIENNIE' : `CO ${l} DNI`;
      } else if (jed === 'tygodnie') {
        opisPowtarzania = l === 1 ? 'CO TYDZIEŃ' : `CO ${l} TYG.`;
      } else {
        opisPowtarzania = l === 1 ? 'CO MIESIĄC' : `CO ${l} MIES.`;
      }
    }

    // 1. Zapisujemy wzorzec obowiązku
    const newObligation = await pool.query(
      `INSERT INTO obowiazki (id_rodziny, nazwa_obowiazku, typ_powtarzania, dni_tygodnia, co_ile_dni, uczestnicy)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        id_rodziny,
        nazwa_obowiazku.trim().toUpperCase(),
        typ_powtarzania || 'dni_tygodnia',
        opisPowtarzania,
        typ_powtarzania === 'co_ile_dni' ? l : null,
        uczestnicy,
      ]
    );

    // 2. Data początkowa
    let startDate = new Date();
    if (data_rozpoczecia && String(data_rozpoczecia).trim()) {
      const wpisana = String(data_rozpoczecia).trim();
      const sep = wpisana.includes('.') ? '.' : '-';
      const parts = wpisana.split(sep);
      if (parts.length === 3) {
        if (parts[0].length <= 2 && parts[2].length === 4) {
          startDate = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
        } else if (parts[0].length === 4) {
          startDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        }
      }
    }
    if (isNaN(startDate.getTime())) {
      startDate = new Date();
    }
    startDate.setHours(0, 0, 0, 0);

    const dates = [];
    const dniMap = {
      'ND': 0, 'NIEDZIELA': 0,
      'PON': 1, 'PONIEDZIAŁEK': 1,
      'WT': 2, 'WTOREK': 2,
      'ŚR': 3, 'ŚRODA': 3,
      'CZW': 4, 'CZWARTEK': 4,
      'PT': 5, 'PIĄTEK': 5,
      'SOB': 6, 'SOBOTA': 6,
    };

    if (typ_powtarzania === 'dni_tygodnia') {
      const wybraneDniStr = (dni_tygodnia || '').toUpperCase();
      const targetDays = [];
      Object.keys(dniMap).forEach((d) => {
        if (wybraneDniStr.includes(d) && !targetDays.includes(dniMap[d])) {
          targetDays.push(dniMap[d]);
        }
      });

      for (let i = 0; i < 56; i++) {
        const d = new Date(startDate);
        d.setDate(d.getDate() + i);
        if (targetDays.includes(d.getDay())) {
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          dates.push(`${y}-${m}-${day}`);
        }
      }
    } else {
      // Co ile jednostek (dni, tygodnie, miesiące)
      if (jed === 'miesiace') {
        for (let i = 0; i < 6 * l; i += l) {
          const d = new Date(startDate);
          d.setMonth(d.getMonth() + i);
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          dates.push(`${y}-${m}-${day}`);
        }
      } else {
        const stepDays = jed === 'tygodnie' ? l * 7 : l;
        for (let i = 0; i < 60; i += stepDays) {
          const d = new Date(startDate);
          d.setDate(d.getDate() + i);
          const y = d.getFullYear();
          const m = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          dates.push(`${y}-${m}-${day}`);
        }
      }
    }

    // 3. Rotacyjne tworzenie zadań w lista_obowiazkow
    for (let idx = 0; idx < dates.length; idx++) {
      const assignedUserId = uczestnicy[idx % uczestnicy.length];
      await pool.query(
        `INSERT INTO lista_obowiazkow (nazwa_zadania, data_zadania, czy_w_kalendarzu, id_uzytkownika, czy_wykonane, czas_powtarzania)
         VALUES ($1, $2, true, $3, false, 'rotacyjne')`,
        [nazwa_obowiazku.trim().toUpperCase(), dates[idx], assignedUserId]
      );
    }

    res.json({ message: 'Dodano obowiązek i przydzielono zadania rotacyjnie!', obowiazek: newObligation.rows[0], wygenerowanoZadan: dates.length });
  } catch (err) {
    console.error('Błąd tworzenia obowiązku:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas tworzenia obowiązku: ' + err.message });
  }
});

// Usuwanie obowiązku
// ─── PRZEJĘCIE ZADANIA ROTACYJNEGO ───────────────────────────────────────────
// Pozwala aktualnemu użytkownikowi przejąć zadanie rotacyjne należące do innej
// osoby z tej samej rodziny. Własnych zadań (czas_powtarzania IS NULL) nie można
// przejąć – są zablokowane po stronie serwera.
app.patch('/api/zadania/:id_zadania/przejmij', async (req, res) => {
  const { id_zadania } = req.params;
  const { id_uzytkownika_nowego } = req.body;

  if (!id_uzytkownika_nowego) {
    return res.status(400).json({ error: 'Podaj id_uzytkownika_nowego!' });
  }

  try {
    // Pobierz zadanie wraz z rodziną obecnego właściciela
    const zadanieRes = await pool.query(
      `SELECT l.id_zadania, l.czas_powtarzania, l.id_uzytkownika AS obecny_wlasciciel,
              u.id_rodziny AS rodzina_obecnego
       FROM lista_obowiazkow l
       JOIN uzytkownicy u ON l.id_uzytkownika = u.id_uzytkownika
       WHERE l.id_zadania = $1`,
      [id_zadania]
    );

    if (zadanieRes.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono zadania!' });
    }

    const zadanie = zadanieRes.rows[0];

    // Blokada 1: tylko zadania rotacyjne można przejąć
    if (zadanie.czas_powtarzania !== 'rotacyjne') {
      return res.status(403).json({ error: 'Można przejąć tylko zadania rotacyjne!' });
    }

    // Blokada 2: nowy użytkownik musi być z tej samej rodziny
    const nowyUzytRes = await pool.query(
      'SELECT id_rodziny FROM uzytkownicy WHERE id_uzytkownika = $1',
      [id_uzytkownika_nowego]
    );

    if (nowyUzytRes.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono nowego użytkownika!' });
    }

    if (String(nowyUzytRes.rows[0].id_rodziny) !== String(zadanie.rodzina_obecnego)) {
      return res.status(403).json({ error: 'Użytkownicy muszą być z tej samej rodziny!' });
    }

    // Blokada 3: nie można przejąć własnego zadania
    if (String(zadanie.obecny_wlasciciel) === String(id_uzytkownika_nowego)) {
      return res.status(400).json({ error: 'To już jest twoje zadanie!' });
    }

    // Zmiana właściciela
    const updated = await pool.query(
      `UPDATE lista_obowiazkow
       SET id_uzytkownika = $1, czy_wykonane = false
       WHERE id_zadania = $2
       RETURNING id_zadania, nazwa_zadania, czas_powtarzania, id_uzytkownika, czy_wykonane, czy_w_kalendarzu,
                 TO_CHAR(data_zadania, 'YYYY-MM-DD') AS data_zadania`,
      [id_uzytkownika_nowego, id_zadania]
    );

    res.json({ message: 'Zadanie zostało przejęte!', zadanie: updated.rows[0] });
  } catch (err) {
    console.error('Błąd przejęcia zadania:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas przejęcia zadania: ' + err.message });
  }
});

app.delete('/api/obowiazki/:id_obowiazku', async (req, res) => {
  const { id_obowiazku } = req.params;
  try {
    await pool.query('DELETE FROM obowiazki WHERE id_obowiazku = $1', [id_obowiazku]);
    res.json({ message: 'Usunięto obowiązek!' });
  } catch (err) {
    console.error('Błąd usuwania obowiązku:', err.message);
    res.status(500).json({ error: 'Błąd serwera' });
  }
});


const PORT = 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Serwer działa na http://localhost:${PORT}`);
});