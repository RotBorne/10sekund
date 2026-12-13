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

// Helper: weryfikacja uprawnień administratora rodziny
const czyJestAdminem = async (idUzytkownika) => {
  if (!idUzytkownika) return false;
  const res = await pool.query(
    'SELECT typ_mieszkanca FROM uzytkownicy WHERE id_uzytkownika = $1',
    [idUzytkownika]
  );
  return res.rows.length > 0 && res.rows[0].typ_mieszkanca === 'admin';
};

//zmiana statusu, nazwy lub widoczności zadania w kalendarzu
app.patch('/api/zadania/:id_zadania', async (req, res) => {
  const { id_zadania } = req.params;
  const { czy_wykonane, czy_w_kalendarzu, nazwa_zadania, id_uzytkownika_akcja } = req.body;

  try {
    const checkTask = await pool.query(
      'SELECT czas_powtarzania, id_uzytkownika, nazwa_zadania FROM lista_obowiazkow WHERE id_zadania = $1',
      [id_zadania]
    );
    if (checkTask.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono zadania!' });
    }

    const zadanie = checkTask.rows[0];
    const isRotacyjne = zadanie.czas_powtarzania === 'rotacyjne';

    // Blokada zmiany statusu wykonania zadania innego użytkownika
    if (
      czy_wykonane !== undefined &&
      id_uzytkownika_akcja !== undefined &&
      Number(id_uzytkownika_akcja) !== Number(zadanie.id_uzytkownika)
    ) {
      return res.status(403).json({ error: 'Nie możesz zmieniać statusu zadania innego użytkownika!' });
    }

    // Weryfikacja uprawnień przy zmianie nazwy zadania
    let nowaNazwa = null;
    if (nazwa_zadania !== undefined && String(nazwa_zadania).trim() !== '') {
      if (isRotacyjne) {
        const isAdmin = await czyJestAdminem(id_uzytkownika_akcja);
        if (!isAdmin) {
          return res.status(403).json({ error: 'Tylko administrator może edytować zadanie rotacyjne!' });
        }
        nowaNazwa = String(nazwa_zadania).trim().toUpperCase();
      } else {
        if (id_uzytkownika_akcja !== undefined && Number(id_uzytkownika_akcja) !== Number(zadanie.id_uzytkownika)) {
          return res.status(403).json({ error: 'Tylko właściciel może edytować własne zadanie!' });
        }
        nowaNazwa = String(nazwa_zadania).trim();
      }
    }

    // Jeśli zadanie jest rotacyjne, nie można go ukryć ze wspólnego kalendarza
    const finalCzyWKalendarzu = isRotacyjne ? true : (czy_w_kalendarzu !== undefined ? czy_w_kalendarzu : null);

    await pool.query(
      `UPDATE lista_obowiazkow 
       SET czy_wykonane = COALESCE($1, czy_wykonane),
           czy_w_kalendarzu = COALESCE($2, czy_w_kalendarzu),
           nazwa_zadania = COALESCE($3, nazwa_zadania)
       WHERE id_zadania = $4`,
      [
        czy_wykonane !== undefined ? czy_wykonane : null,
        finalCzyWKalendarzu,
        nowaNazwa,
        id_zadania,
      ]
    );
    res.json({ message: 'Zaktualizowano zadanie!', nazwa_zadania: nowaNazwa || zadanie.nazwa_zadania });
  } catch (err) {
    console.error('Błąd aktualizacji zadania:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas aktualizacji zadania' });
  }
});

//usuwanie zadania (zarówno DELETE jak i POST jako fallback) — usuwa również w przeszłość i ze statystyk
const usunZadanieHandler = async (req, res) => {
  const { id_zadania } = req.params;
  const idUzytkownikaAkcja = req.body?.id_uzytkownika_akcja || req.query?.id_uzytkownika_akcja;

  try {
    const checkTask = await pool.query(
      `SELECT l.czas_powtarzania, l.id_uzytkownika, l.nazwa_zadania, u.id_rodziny
       FROM lista_obowiazkow l
       JOIN uzytkownicy u ON l.id_uzytkownika = u.id_uzytkownika
       WHERE l.id_zadania = $1`,
      [id_zadania]
    );
    if (checkTask.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono takiego zadania w bazie!' });
    }

    const zadanie = checkTask.rows[0];
    if (zadanie.czas_powtarzania === 'rotacyjne') {
      const isAdmin = await czyJestAdminem(idUzytkownikaAkcja);
      if (!isAdmin) {
        return res.status(403).json({ error: 'Tylko administrator może usunąć zadanie rotacyjne!' });
      }
      // Usuwamy całą serię zadania rotacyjnego (przeszłość, teraźniejszość, przyszłość i statystyki)
      await pool.query(
        `DELETE FROM czas_wykonania
         WHERE id_zadania IN (
           SELECT l2.id_zadania FROM lista_obowiazkow l2
           JOIN uzytkownicy u2 ON l2.id_uzytkownika = u2.id_uzytkownika
           WHERE UPPER(l2.nazwa_zadania) = UPPER($1)
             AND l2.czas_powtarzania = 'rotacyjne'
             AND u2.id_rodziny = $2
         )`,
        [zadanie.nazwa_zadania, zadanie.id_rodziny]
      ).catch(() => {});

      await pool.query(
        `DELETE FROM lista_obowiazkow
         WHERE UPPER(nazwa_zadania) = UPPER($1)
           AND czas_powtarzania = 'rotacyjne'
           AND id_uzytkownika IN (SELECT id_uzytkownika FROM uzytkownicy WHERE id_rodziny = $2)`,
        [zadanie.nazwa_zadania, zadanie.id_rodziny]
      );

      await pool.query(
        `DELETE FROM obowiazki WHERE UPPER(nazwa_obowiazku) = UPPER($1) AND id_rodziny = $2`,
        [zadanie.nazwa_zadania, zadanie.id_rodziny]
      );

      return res.json({ message: 'Usunięto zadanie rotacyjne z kalendarza i statystyk!', id_zadania });
    }

    // Zadanie indywidualne: może usunąć tylko właściciel
    if (idUzytkownikaAkcja && Number(idUzytkownikaAkcja) !== Number(zadanie.id_uzytkownika)) {
      return res.status(403).json({ error: 'Tylko właściciel może usunąć własne zadanie!' });
    }

    await pool.query('DELETE FROM czas_wykonania WHERE id_zadania = $1', [id_zadania]).catch(() => {});
    await pool.query('DELETE FROM lista_obowiazkow WHERE id_zadania = $1', [id_zadania]);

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

// Helpery dat dla obowiązków rotacyjnych
const formatujDateISO = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatujDatePL = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${day}.${m}.${y}`;
};

const parsujDateWejsciowa = (str) => {
  if (!str || !String(str).trim()) return null;
  const wpisana = String(str).trim();
  const sep = wpisana.includes('.') ? '.' : '-';
  const parts = wpisana.split(sep);
  if (parts.length !== 3) return null;
  let d = null;
  if (parts[0].length <= 2 && parts[2].length === 4) {
    d = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
  } else if (parts[0].length === 4) {
    d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  }
  if (!d || isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
};

const pobierzPoczatekNastepnegoTygodnia = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const dzienTyg = d.getDay(); // 0=Nd, 1=Pn, ..., 6=Sb
  const dniDoPoniedzialku = dzienTyg === 0 ? 1 : 8 - dzienTyg;
  d.setDate(d.getDate() + dniDoPoniedzialku);
  return d;
};

const budujOpisPowtarzania = (typPowtarzania, dniTygodnia, liczba, jednostka) => {
  const l = Math.max(1, parseInt(liczba, 10) || 1);
  const jed = jednostka || 'dni';
  if (typPowtarzania === 'dni_tygodnia') {
    return dniTygodnia || 'TYDZIEŃ';
  }
  if (jed === 'dni') return l === 1 ? 'CODZIENNIE' : `CO ${l} DNI`;
  if (jed === 'tygodnie') return l === 1 ? 'CO TYDZIEŃ' : `CO ${l} TYG.`;
  return l === 1 ? 'CO MIESIĄC' : `CO ${l} MIES.`;
};

const generujDatyObowiazku = (typPowtarzania, dniTygodnia, liczba, jednostka, startDate) => {
  const dates = [];
  const l = Math.max(1, parseInt(liczba, 10) || 1);
  const jed = jednostka || 'dni';
  const dniMap = {
    'ND': 0, 'NIEDZIELA': 0,
    'PON': 1, 'PONIEDZIAŁEK': 1,
    'WT': 2, 'WTOREK': 2,
    'ŚR': 3, 'ŚRODA': 3,
    'CZW': 4, 'CZWARTEK': 4,
    'PT': 5, 'PIĄTEK': 5,
    'SOB': 6, 'SOBOTA': 6,
  };

  if (typPowtarzania === 'dni_tygodnia') {
    const wybraneDniStr = (dniTygodnia || '').toUpperCase();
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
        dates.push(formatujDateISO(d));
      }
    }
  } else if (jed === 'miesiace') {
    for (let i = 0; i < 6 * l; i += l) {
      const d = new Date(startDate);
      d.setMonth(d.getMonth() + i);
      dates.push(formatujDateISO(d));
    }
  } else {
    const stepDays = jed === 'tygodnie' ? l * 7 : l;
    for (let i = 0; i < 60; i += stepDays) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      dates.push(formatujDateISO(d));
    }
  }
  return dates;
};

// Pobieranie listy zdefiniowanych obowiązków rodziny wraz z aktualnym wykonawcą
app.get('/api/obowiazki/:id_rodziny', async (req, res) => {
  const { id_rodziny } = req.params;
  try {
    const result = await pool.query(
      `SELECT o.*,
              (
                SELECT u.id_uzytkownika
                FROM lista_obowiazkow l
                JOIN uzytkownicy u ON l.id_uzytkownika = u.id_uzytkownika
                WHERE UPPER(l.nazwa_zadania) = UPPER(o.nazwa_obowiazku)
                  AND l.czas_powtarzania = 'rotacyjne'
                  AND u.id_rodziny = o.id_rodziny
                  AND l.czy_wykonane = false
                  AND l.data_zadania >= CURRENT_DATE
                ORDER BY l.data_zadania ASC, l.id_zadania ASC
                LIMIT 1
              ) AS aktualny_wykonawca_id,
              (
                SELECT u.login
                FROM lista_obowiazkow l
                JOIN uzytkownicy u ON l.id_uzytkownika = u.id_uzytkownika
                WHERE UPPER(l.nazwa_zadania) = UPPER(o.nazwa_obowiazku)
                  AND l.czas_powtarzania = 'rotacyjne'
                  AND u.id_rodziny = o.id_rodziny
                  AND l.czy_wykonane = false
                  AND l.data_zadania >= CURRENT_DATE
                ORDER BY l.data_zadania ASC, l.id_zadania ASC
                LIMIT 1
              ) AS aktualny_wykonawca_login
       FROM obowiazki o
       WHERE o.id_rodziny = $1
       ORDER BY o.id_obowiazku ASC`,
      [id_rodziny]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Błąd pobierania obowiązków:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas pobierania obowiązków' });
  }
});

// Tworzenie nowego obowiązku (wyłącznie administrator)
app.post('/api/obowiazki', async (req, res) => {
  const {
    id_rodziny,
    nazwa_obowiazku,
    typ_powtarzania,
    dni_tygodnia,
    liczba,
    jednostka,
    data_rozpoczecia,
    co_ile_dni,
    uczestnicy,
    id_uzytkownika_akcja,
  } = req.body;

  try {
    const isAdmin = await czyJestAdminem(id_uzytkownika_akcja);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Tylko administrator może dodawać zadania rotacyjne!' });
    }

    const listaUczestnikow = [
      ...new Set(
        (Array.isArray(uczestnicy) ? uczestnicy : [])
          .map((id) => parseInt(id, 10))
          .filter((id) => !isNaN(id))
      ),
    ];

    if (!id_rodziny || !nazwa_obowiazku || listaUczestnikow.length === 0) {
      return res.status(400).json({ error: 'Podaj nazwę obowiązku i wybierz co najmniej jedną osobę!' });
    }

    const typPowt = typ_powtarzania || 'dni_tygodnia';
    const l = Math.max(1, parseInt(liczba || co_ile_dni, 10) || 1);
    const jed = jednostka || 'dni';
    const opisPowtarzania = budujOpisPowtarzania(typPowt, dni_tygodnia, l, jed);

    const dzisiaj = new Date();
    dzisiaj.setHours(0, 0, 0, 0);
    const jutro = new Date(dzisiaj);
    jutro.setDate(jutro.getDate() + 1);

    let startDate = dzisiaj;
    if (typPowt === 'co_ile_dni') {
      const parsed = parsujDateWejsciowa(data_rozpoczecia);
      startDate = parsed || jutro;
      if (startDate < dzisiaj) {
        return res.status(400).json({ error: `Wybierz datę po ${formatujDatePL(dzisiaj)}` });
      }
    } else if (data_rozpoczecia) {
      const parsed = parsujDateWejsciowa(data_rozpoczecia);
      if (parsed && parsed >= dzisiaj) startDate = parsed;
    }

    // 1. Zapisujemy wzorzec obowiązku
    const newObligation = await pool.query(
      `INSERT INTO obowiazki (id_rodziny, nazwa_obowiazku, typ_powtarzania, dni_tygodnia, co_ile_dni, uczestnicy)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        id_rodziny,
        nazwa_obowiazku.trim().toUpperCase(),
        typPowt,
        opisPowtarzania,
        typPowt === 'co_ile_dni' ? l : null,
        listaUczestnikow,
      ]
    );

    // 2. Generowanie dat i rotacyjne przydzielanie
    const dates = generujDatyObowiazku(typPowt, dni_tygodnia, l, jed, startDate);

    for (let idx = 0; idx < dates.length; idx++) {
      const assignedUserId = listaUczestnikow[idx % listaUczestnikow.length];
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

// Edycja obowiązku rotacyjnego (wyłącznie administrator) — aktualizuje harmonogram WYŁĄCZNIE W PRZYSZŁOŚĆ
app.patch('/api/obowiazki/:id_obowiazku', async (req, res) => {
  const { id_obowiazku } = req.params;
  const {
    nazwa_obowiazku,
    typ_powtarzania,
    dni_tygodnia,
    liczba,
    jednostka,
    data_rozpoczecia,
    uczestnicy,
    id_uzytkownika_akcja,
  } = req.body;

  try {
    const isAdmin = await czyJestAdminem(id_uzytkownika_akcja);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Tylko administrator może edytować zadania rotacyjne!' });
    }

    const existingRes = await pool.query('SELECT * FROM obowiazki WHERE id_obowiazku = $1', [id_obowiazku]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono obowiązku!' });
    }
    const existing = existingRes.rows[0];

    const listaUczestnikow = [
      ...new Set(
        (Array.isArray(uczestnicy) ? uczestnicy : existing.uczestnicy || [])
          .map((id) => parseInt(id, 10))
          .filter((id) => !isNaN(id))
      ),
    ];

    if (!nazwa_obowiazku || listaUczestnikow.length === 0) {
      return res.status(400).json({ error: 'Podaj nazwę zadania i wybierz co najmniej jedną osobę!' });
    }

    const typPowt = typ_powtarzania || existing.typ_powtarzania || 'dni_tygodnia';
    const l = Math.max(1, parseInt(liczba || existing.co_ile_dni, 10) || 1);
    const jed = jednostka || 'dni';
    const nowaNazwa = nazwa_obowiazku.trim().toUpperCase();
    const opisPowtarzania = budujOpisPowtarzania(typPowt, dni_tygodnia || existing.dni_tygodnia, l, jed);

    const dzisiaj = new Date();
    dzisiaj.setHours(0, 0, 0, 0);
    const jutro = new Date(dzisiaj);
    jutro.setDate(jutro.getDate() + 1);

    let odKiedyDate = jutro;
    if (typPowt === 'co_ile_dni' && data_rozpoczecia) {
      const parsed = parsujDateWejsciowa(data_rozpoczecia);
      if (parsed) {
        if (parsed < dzisiaj) {
          return res.status(400).json({ error: `Wybierz datę po ${formatujDatePL(dzisiaj)}` });
        }
        // Zmiana obowiązuje najwcześniej od następnego dnia (jutro)
        odKiedyDate = parsed > jutro ? parsed : jutro;
      }
    }

    const odKiedyISO = formatujDateISO(odKiedyDate);

    // 1. Usuwamy wyłącznie przyszłe wystąpienia (od daty granicznej włącznie); przeszłość i historia pozostają nienaruszone!
    await pool.query(
      `DELETE FROM czas_wykonania
       WHERE id_zadania IN (
         SELECT l2.id_zadania FROM lista_obowiazkow l2
         JOIN uzytkownicy u2 ON l2.id_uzytkownika = u2.id_uzytkownika
         WHERE UPPER(l2.nazwa_zadania) = UPPER($1)
           AND l2.czas_powtarzania = 'rotacyjne'
           AND l2.data_zadania >= $2
           AND u2.id_rodziny = $3
       )`,
      [existing.nazwa_obowiazku, odKiedyISO, existing.id_rodziny]
    ).catch(() => {});

    await pool.query(
      `DELETE FROM lista_obowiazkow
       WHERE UPPER(nazwa_zadania) = UPPER($1)
         AND czas_powtarzania = 'rotacyjne'
         AND data_zadania >= $2
         AND id_uzytkownika IN (SELECT id_uzytkownika FROM uzytkownicy WHERE id_rodziny = $3)`,
      [existing.nazwa_obowiazku, odKiedyISO, existing.id_rodziny]
    );

    // 2. Aktualizujemy definicję obowiązku
    const updatedObow = await pool.query(
      `UPDATE obowiazki
       SET nazwa_obowiazku = $1,
           typ_powtarzania = $2,
           dni_tygodnia = $3,
           co_ile_dni = $4,
           uczestnicy = $5
       WHERE id_obowiazku = $6
       RETURNING *`,
      [
        nowaNazwa,
        typPowt,
        opisPowtarzania,
        typPowt === 'co_ile_dni' ? l : null,
        listaUczestnikow,
        id_obowiazku,
      ]
    );

    // 3. Generujemy nowy harmonogram od daty wejścia zmian w życie
    const dates = generujDatyObowiazku(typPowt, dni_tygodnia || existing.dni_tygodnia, l, jed, odKiedyDate);
    for (let idx = 0; idx < dates.length; idx++) {
      const assignedUserId = listaUczestnikow[idx % listaUczestnikow.length];
      await pool.query(
        `INSERT INTO lista_obowiazkow (nazwa_zadania, data_zadania, czy_w_kalendarzu, id_uzytkownika, czy_wykonane, czas_powtarzania)
         VALUES ($1, $2, true, $3, false, 'rotacyjne')`,
        [nowaNazwa, dates[idx], assignedUserId]
      );
    }

    res.json({
      message: 'Zaktualizowano obowiązek od ' + formatujDatePL(odKiedyDate),
      obowiazek: updatedObow.rows[0],
      odKiedy: odKiedyISO,
      wygenerowanoZadan: dates.length,
    });
  } catch (err) {
    console.error('Błąd edycji obowiązku:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas edycji obowiązku: ' + err.message });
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
    // Pobierz zadanie wraz z rodziną obecnego właściciela i statusem wykonania
    const zadanieRes = await pool.query(
      `SELECT l.id_zadania, l.czas_powtarzania, l.czy_wykonane, l.id_uzytkownika AS obecny_wlasciciel,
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

    // Blokada 1b: nie można przejąć zadania już oznaczonego jako wykonane
    if (zadanie.czy_wykonane) {
      return res.status(403).json({ error: 'Nie można przejąć zadania, które zostało już wykonane!' });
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
  const idUzytkownikaAkcja = req.body?.id_uzytkownika_akcja || req.query?.id_uzytkownika_akcja;

  try {
    const isAdmin = await czyJestAdminem(idUzytkownikaAkcja);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Tylko administrator może usuwać obowiązki rotacyjne!' });
    }

    const obowRes = await pool.query(
      'SELECT id_rodziny, nazwa_obowiazku FROM obowiazki WHERE id_obowiazku = $1',
      [id_obowiazku]
    );

    if (obowRes.rows.length > 0) {
      const { id_rodziny, nazwa_obowiazku } = obowRes.rows[0];
      await pool.query(
        `DELETE FROM czas_wykonania
         WHERE id_zadania IN (
           SELECT l2.id_zadania FROM lista_obowiazkow l2
           JOIN uzytkownicy u2 ON l2.id_uzytkownika = u2.id_uzytkownika
           WHERE UPPER(l2.nazwa_zadania) = UPPER($1)
             AND l2.czas_powtarzania = 'rotacyjne'
             AND u2.id_rodziny = $2
         )`,
        [nazwa_obowiazku, id_rodziny]
      ).catch(() => {});

      await pool.query(
        `DELETE FROM lista_obowiazkow
         WHERE UPPER(nazwa_zadania) = UPPER($1)
           AND czas_powtarzania = 'rotacyjne'
           AND id_uzytkownika IN (SELECT id_uzytkownika FROM uzytkownicy WHERE id_rodziny = $2)`,
        [nazwa_obowiazku, id_rodziny]
      );
    }

    await pool.query('DELETE FROM obowiazki WHERE id_obowiazku = $1', [id_obowiazku]);
    res.json({ message: 'Usunięto obowiązek z kalendarza i statystyk!' });
  } catch (err) {
    console.error('Błąd usuwania obowiązku:', err.message);
    res.status(500).json({ error: 'Błąd serwera' });
  }
});

// Statystyki rodziny wyliczane wyłącznie z istniejących kolumn w bazie (tylko zadania rotacyjne)
app.get('/api/statystyki/:id_rodziny', async (req, res) => {
  const { id_rodziny } = req.params;
  const { okres = '30dni', rok, miesiac } = req.query;

  try {
    // 0. Data założenia rodziny (do ograniczenia wyboru miesięcy na froncie)
    const rodzinaRes = await pool.query(
      `SELECT EXTRACT(YEAR FROM czas_stworzenia)::int AS rok,
              EXTRACT(MONTH FROM czas_stworzenia)::int AS miesiac
       FROM rodzina
       WHERE id_rodziny = $1`,
      [id_rodziny]
    );
    const teraz = new Date();
    const dataZalozeniaRodziny = rodzinaRes.rows[0] || {
      rok: teraz.getFullYear(),
      miesiac: teraz.getMonth() + 1,
    };

    // 1. Warunek okresu na podstawie kolumny data_zadania
    let dateFilterSql = '';
    const params = [id_rodziny];

    if (okres === '30dni') {
      dateFilterSql = `AND l.data_zadania >= CURRENT_DATE - INTERVAL '30 days'`;
    } else if (okres === 'miesiac' && rok && miesiac) {
      params.push(parseInt(rok, 10), parseInt(miesiac, 10));
      dateFilterSql = `AND EXTRACT(YEAR FROM l.data_zadania) = $2 AND EXTRACT(MONTH FROM l.data_zadania) = $3`;
    }

    // 2. Dostępne miesiące z historycznych/przyszłych rekordów zadań rotacyjnych
    const miesiaceRes = await pool.query(
      `SELECT DISTINCT
         EXTRACT(YEAR FROM l.data_zadania)::int AS rok,
         EXTRACT(MONTH FROM l.data_zadania)::int AS miesiac
       FROM lista_obowiazkow l
       JOIN uzytkownicy u ON l.id_uzytkownika = u.id_uzytkownika
       WHERE u.id_rodziny = $1
         AND l.czas_powtarzania = 'rotacyjne'
         AND l.data_zadania IS NOT NULL
       ORDER BY rok DESC, miesiac DESC`,
      [id_rodziny]
    );

    // 3. Podsumowanie ogólne per domownik (tylko osoby mające przypisane zadania rotacyjne w wybranym okresie)
    const domownicyRes = await pool.query(
      `SELECT
         u.id_uzytkownika,
         u.login,
         COUNT(l.id_zadania)::int AS przypisane,
         COUNT(l.id_zadania) FILTER (WHERE l.czy_wykonane = true)::int AS wykonane
       FROM lista_obowiazkow l
       JOIN uzytkownicy u ON l.id_uzytkownika = u.id_uzytkownika
       WHERE u.id_rodziny = $1
         AND l.czas_powtarzania = 'rotacyjne'
         ${dateFilterSql}
       GROUP BY u.id_uzytkownika, u.login
       ORDER BY wykonane DESC, u.login ASC`,
      params
    );

    const sumaWykonanDomu = domownicyRes.rows.reduce((acc, r) => acc + r.wykonane, 0);
    const domownicy = domownicyRes.rows.map((r) => ({
      id_uzytkownika: r.id_uzytkownika,
      login: r.login,
      przypisane: r.przypisane,
      wykonane: r.wykonane,
      procent: sumaWykonanDomu > 0 ? Math.round((r.wykonane / sumaWykonanDomu) * 100) : 0,
    }));

    // 4. Statystyki per zadanie rotacyjne (wyłącznie osoby przypisane do danego zadania w tym okresie)
    const zadaniaRes = await pool.query(
      `SELECT
         UPPER(l.nazwa_zadania) AS nazwa_zadania,
         u.id_uzytkownika,
         u.login,
         COUNT(l.id_zadania)::int AS przypisane,
         COUNT(l.id_zadania) FILTER (WHERE l.czy_wykonane = true)::int AS wykonane
       FROM lista_obowiazkow l
       JOIN uzytkownicy u ON l.id_uzytkownika = u.id_uzytkownika
       WHERE u.id_rodziny = $1
         AND l.czas_powtarzania = 'rotacyjne'
         ${dateFilterSql}
       GROUP BY UPPER(l.nazwa_zadania), u.id_uzytkownika, u.login
       ORDER BY UPPER(l.nazwa_zadania) ASC, wykonane DESC, u.login ASC`,
      params
    );

    const zadaniaMap = {};
    zadaniaRes.rows.forEach((row) => {
      if (!zadaniaMap[row.nazwa_zadania]) {
        zadaniaMap[row.nazwa_zadania] = {
          nazwa_zadania: row.nazwa_zadania,
          wykonano_lacznie: 0,
          uczestnicy: [],
        };
      }
      zadaniaMap[row.nazwa_zadania].wykonano_lacznie += row.wykonane;
      zadaniaMap[row.nazwa_zadania].uczestnicy.push({
        id_uzytkownika: row.id_uzytkownika,
        login: row.login,
        przypisane: row.przypisane,
        wykonane: row.wykonane,
      });
    });

    const zadania = Object.values(zadaniaMap).map((z) => ({
      nazwa_zadania: z.nazwa_zadania,
      wykonano_lacznie: z.wykonano_lacznie,
      uczestnicy: z.uczestnicy.map((u) => ({
        ...u,
        procent: z.wykonano_lacznie > 0 ? Math.round((u.wykonane / z.wykonano_lacznie) * 100) : 0,
      })),
    }));

    res.json({
      data_zalozenia_rodziny: dataZalozeniaRodziny,
      dostepne_miesiace: miesiaceRes.rows,
      podsumowanie: {
        wykonano_lacznie: sumaWykonanDomu,
        domownicy,
      },
      zadania,
    });
  } catch (err) {
    console.error('Błąd pobierania statystyk:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas pobierania statystyk' });
  }
});


const PORT = 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Serwer działa na http://localhost:${PORT}`);
});