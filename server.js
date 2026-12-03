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

const pobierzLubUtworzIdUzytkownika = async (login) => {
  const cleanLogin = String(login).trim();
  const existing = await pool.query(
    'SELECT id_uzytkownika FROM uzytkownicy WHERE login = $1',
    [cleanLogin]
  );

  if (existing.rows.length > 0) {
    return existing.rows[0].id_uzytkownika;
  }

  const inserted = await pool.query(
    'INSERT INTO uzytkownicy (login, typ_mieszkanca, czy_na_wyjezdzie) VALUES ($1, $2, $3) RETURNING id_uzytkownika',
    [cleanLogin, 'czlonek', false]
  );

  return inserted.rows[0].id_uzytkownika;
};

app.get('/', (req, res) => {
  res.send('Serwer aplikacji Co Kto? działa poprawnie!');
});

app.get('/api/rodzina/:kod_rodziny/czlonkowie', async (req, res) => {
  const { kod_rodziny } = req.params;

  try {
    const result = await pool.query(
      `SELECT l.login, u.id_uzytkownika, u.typ_mieszkanca, u.czy_na_wyjezdzie
       FROM logowanie l
       LEFT JOIN uzytkownicy u ON u.login = l.login
       WHERE l.kod_rodziny = $1
       ORDER BY l.login ASC`,
      [String(kod_rodziny)]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Błąd pobierania członków rodziny:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas pobierania członków rodziny' });
  }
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
      console.error('Błąd dodawania do tabeli uzytkownicy:', userErr.message);
    }

    res.json({ message: 'Zarejestrowano pomyślnie!' });
  } catch (err) {
    console.error('BŁĄD REJESTRACJI:', err.message);
    res.status(500).json({ error: 'Błąd bazy danych podczas rejestracji' });
  }
});

app.post('/api/logowanie', async (req, res) => {
  const { login, haslo } = req.body;

  console.log(`Próba logowania dla login: ${login}`);

  if (!login || !haslo) {
    return res.status(400).json({ error: 'Wpisz login i hasło!' });
  }

  try {
    const result = await pool.query(
      `SELECT l.*, u.id_uzytkownika, u.id_rodziny, u.typ_mieszkanca, u.czy_na_wyjezdzie
       FROM logowanie l
       LEFT JOIN uzytkownicy u ON u.login = l.login
       WHERE l.login = $1 AND l.haslo = $2`,
      [login, haslo]
    );

    if (result.rows.length === 0) {
      console.log('Logowanie nieudane: nieprawidłowy login lub hasło.');
      return res.status(400).json({ error: 'Nieprawidłowy login lub hasło!' });
    }

    console.log('Logowanie udane dla:', login);
    res.status(200).json({ message: 'Zalogowano pomyślnie!', user: result.rows[0] });
  } catch (err) {
    console.error('Błąd serwera podczas logowania:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas logowania' });
  }
});

app.post('/api/nowa-rodzina', async (req, res) => {
  const { login, nazwa_rodziny, kod_rodziny, rola } = req.body;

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

    await pool.query(
      'INSERT INTO rodzina (kod_rodziny, nazwa_rodziny, typ_rodziny) VALUES ($1, $2, $3)',
      [String(kod_rodziny), nazwa_rodziny || 'Nowa Rodzina', nazwa_rodziny || 'Rodzina']
    );

    if (login && String(login).trim() !== '') {
      await pool.query(
        'UPDATE logowanie SET kod_rodziny = $1 WHERE login = $2',
        [String(kod_rodziny), login]
      );

      await pool.query(
        'UPDATE uzytkownicy SET typ_mieszkanca = $1 WHERE login = $2',
        [rola || 'czlonek', login]
      );
    }

    res.json({ message: 'Pomyślnie utworzono nową rodzinę!' });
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

    if (login && String(login).trim() !== '') {
      await pool.query(
        'UPDATE logowanie SET kod_rodziny = $1 WHERE login = $2',
        [String(kod_rodziny), login]
      );

      if (rola) {
        await pool.query(
          'UPDATE uzytkownicy SET typ_mieszkanca = $1 WHERE login = $2',
          [rola, login]
        );
      }
    }

    res.json({ message: 'Dołączono do rodziny!', rodzina: checkFamily.rows[0] });
  } catch (err) {
    console.error('Błąd dołączania:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas dołączania' });
  }
});

app.get('/api/zadania-kalendarz/:kod_rodziny', async (req, res) => {
  const { kod_rodziny } = req.params;

  try {
    const result = await pool.query(
      `SELECT
         lo.id_zadania,
         lo.nazwa_zadania,
         lo.czas_powtarzania,
         lo.id_uzytkownika,
         lo.czy_wykonane,
         l.login
       FROM lista_obowiazkow lo
       JOIN uzytkownicy u ON lo.id_uzytkownika = u.id_uzytkownika
       JOIN logowanie l ON u.login = l.login
       WHERE l.kod_rodziny = $1
       ORDER BY lo.id_zadania DESC`,
      [String(kod_rodziny)]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Błąd pobierania zadań kalendarza:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas pobierania zadań kalendarza' });
  }
});

app.get('/api/statystyki/:kod_rodziny', async (req, res) => {
  const { kod_rodziny } = req.params;

  try {
    const result = await pool.query(
      `SELECT
         COALESCE(u.id_uzytkownika, 0) AS id_uzytkownika,
         l.login,
         COUNT(lo.id_zadania)::int AS wszystkie_zadania,
         COUNT(CASE WHEN lo.czy_wykonane = true THEN 1 END)::int AS wykonane_zadania
       FROM logowanie l
       LEFT JOIN uzytkownicy u
         ON u.login = l.login
       LEFT JOIN lista_obowiazkow lo
         ON u.id_uzytkownika IS NOT NULL
         AND lo.id_uzytkownika = u.id_uzytkownika
       WHERE l.kod_rodziny = $1
       GROUP BY u.id_uzytkownika, l.login
       ORDER BY l.login ASC`,
      [String(kod_rodziny)]
    );

    const lacznieWykonane = result.rows.reduce(
      (suma, wiersz) => suma + wiersz.wykonane_zadania,
      0
    );

    const statystyki = result.rows.map((wiersz) => {
      const procentZRodziny =
        lacznieWykonane > 0
          ? Math.round((wiersz.wykonane_zadania / lacznieWykonane) * 100)
          : 0;

      const procentSwoich =
        wiersz.wszystkie_zadania > 0
          ? Math.round((wiersz.wykonane_zadania / wiersz.wszystkie_zadania) * 100)
          : 0;

      return {
        id_uzytkownika: wiersz.id_uzytkownika,
        login: wiersz.login,
        wszystkie_zadania: wiersz.wszystkie_zadania,
        wykonane_zadania: wiersz.wykonane_zadania,
        procent_z_rodziny: procentZRodziny,
        procent_swoich: procentSwoich,
      };
    });

    res.json({
      lacznie_wykonane: lacznieWykonane,
      uzytkownicy: statystyki,
    });
  } catch (err) {
    console.error('Błąd pobierania statystyk:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas pobierania statystyk' });
  }
});

app.get('/api/zadania/:id_uzytkownika', async (req, res) => {
  const { id_uzytkownika } = req.params;

  try {
    const result = await pool.query(
      `SELECT
         id_zadania,
         nazwa_zadania,
         czas_powtarzania,
         id_uzytkownika,
         czy_wykonane
       FROM lista_obowiazkow
       WHERE id_uzytkownika = $1
       ORDER BY id_zadania DESC`,
      [id_uzytkownika]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Błąd pobierania zadań:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas pobierania zadań' });
  }
});

app.post('/api/zadania', async (req, res) => {
  const { nazwa_zadania, czas_powtarzania, id_uzytkownika, login, loginy } = req.body;

  const listaLoginow = Array.isArray(loginy) && loginy.length > 0
    ? loginy
    : (login ? [login] : []);

  if (!nazwa_zadania || (listaLoginow.length === 0 && !id_uzytkownika)) {
    return res.status(400).json({ error: 'Nazwa zadania i użytkownik są wymagane!' });
  }

  const powtorzenie = String(czas_powtarzania || 'Jednorazowe').slice(0, 50);

  try {
    const dodaneZadania = [];

    if (listaLoginow.length > 0) {
      for (const pojedynczyLogin of listaLoginow) {
        const docelowyId = await pobierzLubUtworzIdUzytkownika(pojedynczyLogin);
        const result = await pool.query(
          `INSERT INTO lista_obowiazkow (nazwa_zadania, czas_powtarzania, id_uzytkownika, czy_wykonane)
           VALUES ($1, $2, $3, false)
           RETURNING id_zadania, nazwa_zadania, czas_powtarzania, id_uzytkownika, czy_wykonane`,
          [nazwa_zadania, powtorzenie, docelowyId]
        );
        dodaneZadania.push(result.rows[0]);
      }
    } else {
      const result = await pool.query(
        `INSERT INTO lista_obowiazkow (nazwa_zadania, czas_powtarzania, id_uzytkownika, czy_wykonane)
         VALUES ($1, $2, $3, false)
         RETURNING id_zadania, nazwa_zadania, czas_powtarzania, id_uzytkownika, czy_wykonane`,
        [nazwa_zadania, powtorzenie, id_uzytkownika]
      );
      dodaneZadania.push(result.rows[0]);
    }

    res.json({
      message: 'Dodano zadanie pomyślnie!',
      zadanie: dodaneZadania[0],
      zadania: dodaneZadania,
    });
  } catch (err) {
    console.error('Błąd dodawania zadania:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas dodawania zadania' });
  }
});

app.patch('/api/zadania/przypisz', async (req, res) => {
  const { id_zadania, z_id_uzytkownika, z_loginu, do_loginu } = req.body;

  if (!do_loginu) {
    return res.status(400).json({ error: 'Podaj login docelowego użytkownika!' });
  }

  try {
    const targetUserRes = await pool.query(
      `SELECT u.id_uzytkownika, l.login, l.kod_rodziny
       FROM logowanie l
       JOIN uzytkownicy u ON u.login = l.login
       WHERE l.login = $1`,
      [String(do_loginu)]
    );

    if (targetUserRes.rows.length === 0) {
      return res.status(404).json({ error: 'Nie znaleziono docelowego użytkownika!' });
    }

    const docelowyId = targetUserRes.rows[0].id_uzytkownika;

    let updateRes;
    if (id_zadania) {
      updateRes = await pool.query(
        'UPDATE lista_obowiazkow SET id_uzytkownika = $1 WHERE id_zadania = $2 RETURNING *',
        [docelowyId, id_zadania]
      );
    } else if (z_id_uzytkownika) {
      updateRes = await pool.query(
        'UPDATE lista_obowiazkow SET id_uzytkownika = $1 WHERE id_uzytkownika = $2 RETURNING *',
        [docelowyId, z_id_uzytkownika]
      );
    } else if (z_loginu) {
      updateRes = await pool.query(
        `UPDATE lista_obowiazkow lo
         SET id_uzytkownika = $1
         FROM uzytkownicy u
         WHERE lo.id_uzytkownika = u.id_uzytkownika
           AND u.login = $2
         RETURNING lo.*`,
        [docelowyId, String(z_loginu)]
      );
    } else {
      return res.status(400).json({ error: 'Podaj id_zadania, z_id_uzytkownika lub z_loginu!' });
    }

    res.json({
      message: 'Przypisano zadania pomyślnie!',
      zaktualizowane_liczba: updateRes.rowCount,
      zadania: updateRes.rows,
    });
  } catch (err) {
    console.error('Błąd przypisywania zadań:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas przypisywania zadań' });
  }
});

app.patch('/api/zadania/:id_zadania', async (req, res) => {
  const { id_zadania } = req.params;
  const { czy_wykonane } = req.body;

  try {
    await pool.query(
      'UPDATE lista_obowiazkow SET czy_wykonane = $1 WHERE id_zadania = $2',
      [czy_wykonane, id_zadania]
    );
    res.json({ message: 'Zaktualizowano status zadania!' });
  } catch (err) {
    console.error('Błąd aktualizacji zadania:', err.message);
    res.status(500).json({ error: 'Błąd serwera podczas aktualizacji zadania' });
  }
});

const PORT = 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Serwer działa na http://localhost:${PORT}`);
});