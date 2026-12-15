//import bibliotek
import { StatusBar } from 'expo-status-bar';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Agenda, LocaleConfig } from 'react-native-calendars';
import { useFocusEffect } from '@react-navigation/native';

//import scen i komponentów
import Sidebar from '../components/sidebar';
import { getSessionUser } from '../components/session';
import { styles } from '../components/normalStyle';

const API_URL = Platform.OS === 'web'
  ? 'http://localhost:5000'
  : 'http://10.0.2.2:5000';

// Zamienia 'RRRR-MM-DD' lub 'DD.MM.RRRR' na obiekt Date (bez błędu strefy czasowej UTC)
function parsujDateNaObiekt(dataStr) {
  if (!dataStr || dataStr === 'Brak') return null;
  const tekst = String(dataStr).trim();

  // Format RRRR-MM-DD
  let match = tekst.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (match) {
    const rok = Number(match[1]);
    const miesiac = Number(match[2]);
    const dzien = Number(match[3]);
    const d = new Date(rok, miesiac - 1, dzien);
    return (d.getFullYear() === rok && d.getMonth() === miesiac - 1 && d.getDate() === dzien) ? d : null;
  }

  // Format DD.MM.RRRR
  match = tekst.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (match) {
    const dzien = Number(match[1]);
    const miesiac = Number(match[2]);
    const rok = Number(match[3]);
    const d = new Date(rok, miesiac - 1, dzien);
    return (d.getFullYear() === rok && d.getMonth() === miesiac - 1 && d.getDate() === dzien) ? d : null;
  }

  return null;
}

// Zamienia obiekt Date na klucz 'RRRR-MM-DD' wymagany przez react-native-calendars
function formatujKluczDaty(dateObj) {
  if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return null;
  const rok = dateObj.getFullYear();
  const miesiac = String(dateObj.getMonth() + 1).padStart(2, '0');
  const dzien = String(dateObj.getDate()).padStart(2, '0');
  return `${rok}-${miesiac}-${dzien}`;
}

function obliczWykonawceDlaDnia(item, dzienObj, liczbaWystapien, domyslnaListaCzlonkow) {
  const pula = (item.uczestnicy && item.uczestnicy.length > 0)
    ? item.uczestnicy
    : (domyslnaListaCzlonkow.length > 0 ? domyslnaListaCzlonkow : ['Domownicy']);

  if (!pula || pula.length === 0) return null;
  if (pula.length === 1) return pula[0];

  const przesuniecie = item.przesuniecieRotacji || 0;
  const indeks = (((liczbaWystapien + przesuniecie) % pula.length) + pula.length) % pula.length;
  return pula[indeks];
}

export default function Kalendarz({ navigation, route }) {
  const currentUser = route?.params?.user || getSessionUser();
  const idUzytkownika = currentUser?.id_uzytkownika || route?.params?.id_uzytkownika || 1;
  const kodRodziny = currentUser?.kod_rodziny || 'brak_kodu';

  const storage_zadania = `@moje-zadania-${idUzytkownika}`;
  const storage_wspolne = `@wspolne-zadania-${kodRodziny}`;
  const storage_czlonkowie = `@rodzina-czlonkowie-${kodRodziny}`;

  const [zadaniaOsobiste, setZadaniaOsobiste] = useState([]);
  const [zadaniaWspolne, setZadaniaWspolne] = useState([]);
  const [listaCzlonkow, setListaCzlonkow] = useState([]);
  const [ifopen, setifopen] = useState(false);

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  LocaleConfig.locales['polska'] = {
    monthNames: [
      'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
      'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień',
    ],
    monthNamesShort: ['sty.', 'lut.', 'mar.', 'kwi.', 'maj', 'cze.', 'lip.', 'sie.', 'wrz.', 'paź.', 'lis.', 'gru.'],
    dayNames: ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'],
    dayNamesShort: ['pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.', 'ndz.'],
    today: 'dzisiaj',
  };
  LocaleConfig.defaultLocale = 'polska';

  const wczytajWszystkieDane = useCallback(async () => {
    try {
      // 1. Zadania z profilu (osobiste)
      const zapisaneOsobiste = await AsyncStorage.getItem(storage_zadania);
      setZadaniaOsobiste(zapisaneOsobiste ? JSON.parse(zapisaneOsobiste) : []);

      // 2. Zadania wspólne z zadania.js
      const zapisaneWspolne = await AsyncStorage.getItem(storage_wspolne);
      setZadaniaWspolne(zapisaneWspolne ? JSON.parse(zapisaneWspolne) : []);

      // 3. Członkowie rodziny (API z fallbackiem do AsyncStorage)
      if (kodRodziny && kodRodziny !== 'brak_kodu') {
        try {
          const response = await fetch(`${API_URL}/api/rodzina/${encodeURIComponent(kodRodziny)}/czlonkowie`);
          if (response.ok) {
            const pobraniCzlonkowie = await response.json();
            const loginy = Array.isArray(pobraniCzlonkowie)
              ? pobraniCzlonkowie.map((c) => (typeof c === 'string' ? c : c?.login)).filter(Boolean)
              : [];
            if (loginy.length > 0) {
              setListaCzlonkow(loginy);
              await AsyncStorage.setItem(storage_czlonkowie, JSON.stringify(loginy));
              return;
            }
          }
        } catch (apiError) {
          console.log('Brak połączenia z API, pobieram członków z pamięci lokalnej:', apiError);
        }
      }

      const zapisaniCzlonkowie = await AsyncStorage.getItem(storage_czlonkowie);
      if (zapisaniCzlonkowie) {
        setListaCzlonkow(JSON.parse(zapisaniCzlonkowie));
      } else {
        const domyslny = currentUser?.login || currentUser?.nazwa || 'Użytkownik';
        setListaCzlonkow([domyslny]);
      }
    } catch (error) {
      console.error('Błąd podczas wczytywania danych do kalendarza:', error);
    }
  }, [storage_zadania, storage_wspolne, storage_czlonkowie, kodRodziny, currentUser]);

  useEffect(() => {
    wczytajWszystkieDane();
  }, [wczytajWszystkieDane]);

  // Odświeża dane po powrocie na ekran Kalendarza
  useFocusEffect(
    useCallback(() => {
      wczytajWszystkieDane();
    }, [wczytajWszystkieDane])
  );

  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }

  // Buduje słownik { 'RRRR-MM-DD': [wpisy] } dla komponentu Agenda
  const zbudujItemsAgendy = () => {
    const items = {};

    const dodajWpis = (kluczDaty, wpis) => {
      if (!kluczDaty) return;
      if (!items[kluczDaty]) {
        items[kluczDaty] = [];
      }
      items[kluczDaty].push(wpis);
    };

    // A) Zadania z profilu (profil.js)
    zadaniaOsobiste.forEach((item) => {
      if (item.czyWKalendarzu === false) return;
      const dataObj = parsujDateNaObiekt(item.data);
      if (!dataObj) return;

      const klucz = formatujKluczDaty(dataObj);
      dodajWpis(klucz, {
        id: `osobiste-${item.id}`,
        name: item.text,
        zrodlo: 'Osobiste',
        wykonane: !!item.wykonane,
        godzina: null,
        wykonawca: null,
      });
    });

    // B) Zadania wspólne (zadania.js) — z uwzględnieniem powtarzania i rotacji
    const dzis = new Date();
    dzis.setHours(0, 0, 0, 0);
    const koniecZakresu = new Date(dzis);
    koniecZakresu.setDate(koniecZakresu.getDate() + 60);

    const mapaDni = {
      'Niedziela': 0,
      'Poniedziałek': 1,
      'Wtorek': 2,
      'Środa': 3,
      'Czwartek': 4,
      'Piątek': 5,
      'Sobota': 6,
    };

    zadaniaWspolne.forEach((item) => {
      const startObj = parsujDateNaObiekt(item.data);
      if (!startObj) return;
      startObj.setHours(0, 0, 0, 0);

      const typ = item.typPowtarzania || 'jednorazowe';
      const wykonawcyTekst = item.uczestnicy && item.uczestnicy.length > 0
        ? item.uczestnicy.map((u) => (u.startsWith('@') ? u : `@${u}`)).join(', ')
        : 'Wszyscy';

      if (typ === 'jednorazowe') {
        const klucz = formatujKluczDaty(startObj);
        const wykonawca = item.czyRotowac
          ? obliczWykonawceDlaDnia(item, startObj, 0, listaCzlonkow)
          : wykonawcyTekst;

        dodajWpis(klucz, {
          id: `wspolne-${item.id}-${klucz}`,
          name: item.text,
          zrodlo: 'Wspólne',
          godzina: item.godzina || null,
          wykonawca,
        });
        return;
      }

      // Zadania powtarzalne: generujemy wystąpienia w zakresie [startObj, koniecZakresu]
      const interwal = Math.max(1, parseInt(item.interwalDni, 10) || 1);
      const wybraneNumeryDni = Array.isArray(item.dniTygodnia)
        ? item.dniTygodnia.map((d) => mapaDni[d]).filter((n) => n !== undefined)
        : [];

      let wystapienieIndex = 0;
      const cursor = new Date(startObj);

      while (cursor <= koniecZakresu) {
        let pasuje = false;

        if (typ === 'codziennie') {
          pasuje = true;
        } else if (typ === 'co_tydzien') {
          const diffDni = Math.round((cursor - startObj) / (1000 * 60 * 60 * 24));
          pasuje = diffDni % 7 === 0;
        } else if (typ === 'co_ile_dni') {
          const diffDni = Math.round((cursor - startObj) / (1000 * 60 * 60 * 24));
          pasuje = diffDni % interwal === 0;
        } else if (typ === 'dni_tygodnia') {
          pasuje = wybraneNumeryDni.includes(cursor.getDay());
        }

        if (pasuje) {
          const klucz = formatujKluczDaty(cursor);
          const wykonawca = item.czyRotowac
            ? obliczWykonawceDlaDnia(item, cursor, wystapienieIndex, listaCzlonkow)
            : wykonawcyTekst;

          dodajWpis(klucz, {
            id: `wspolne-${item.id}-${klucz}`,
            name: item.text,
            zrodlo: 'Wspólne',
            godzina: item.godzina || null,
            wykonawca,
          });
          wystapienieIndex++;
        }

        cursor.setDate(cursor.getDate() + 1);
      }
    });

    return items;
  };

  const itemsAgendy = zbudujItemsAgendy();
  const dzisiejszyKlucz = formatujKluczDaty(new Date());

  const brakZadan = () => (
    <Text style={localStyles.normal}>Brak zadań na ten dzień</Text>
  );

  const renderItem = (item) => (
    <View
      style={[
        localStyles.kartaZadania,
        item.zrodlo === 'Osobiste' ? localStyles.kartaOsobista : localStyles.kartaWspolna,
      ]}
    >
      <View style={localStyles.naglowekKarty}>
        <Text style={[localStyles.agendaText, item.wykonane && localStyles.wykonaneTekst]}>
          {item.name}
        </Text>
        <Text style={localStyles.badgeZrodlo}>{item.zrodlo}</Text>
      </View>

      {(item.godzina || item.wykonawca) && (
        <View style={localStyles.szczegolyKarty}>
          {item.godzina ? <Text style={localStyles.metaTekst}>Godz.: {item.godzina}</Text> : null}
          {item.wykonawca ? <Text style={localStyles.metaTekst}>Wykonawca: {item.wykonawca}</Text> : null}
        </View>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={styles.container}>
          <View style={[styles.header, { flexDirection: 'row' }]}>
            <TouchableOpacity style={[styles.sidebarButton, { alignContent: 'center' }]} onPress={() => setifopen(true)}>
              <Text style={styles.sidebarText}>...</Text>
            </TouchableOpacity>
            <Text style={styles.whiteHeaderText}> Co Kto?</Text>
          </View>

          <View style={styles.body}>
            <Text style={styles.blackHeaderText}>Kalendarz</Text>
            <Agenda
              style={localStyles.agenda}
              items={itemsAgendy}
              selected={dzisiejszyKlucz}
              renderItem={renderItem}
              renderEmptyData={brakZadan}
              theme={{
                agendaKnobColor: '#7a4928',
                agendaDayTextColor: '#5c3419',
                agendaDayNumColor: '#2b1206',
                agendaTodayColor: '#9c3d10',
                selectedDayBackgroundColor: '#4e1f08',
                selectedDayTextColor: '#fff7f0',
                todayTextColor: '#9c3d10',
                dotColor: '#6e2c0d',
                selectedDotColor: '#fff7f0',
                textSectionTitleColor: '#5c3419',
                monthTextColor: '#3a1606',
                arrowColor: '#5c3419',
              }}
            />
          </View>
        </View>
      </ScrollView>

      {ifopen ? <Sidebar navigation={navigation} onClose={() => setifopen(false)} /> : null}
      <StatusBar style="auto" />
    </View>
  );
}

const localStyles = StyleSheet.create({
  normal: {
    fontSize: 20,
    textAlign: 'center',
    fontWeight: '600',
    color: '#4d4d4d',
    fontStyle: 'italic',
    marginTop: 20,
  },
  agenda: {
    width: '100%',
    minHeight: 450,
    fontSize: 15,
    fontFamily: 'common font',
  },
  kartaZadania: {
    padding: 10,
    marginVertical: 6,
    marginHorizontal: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#a88972',
  },
  kartaOsobista: {
    backgroundColor: '#fff3e6',
  },
  kartaWspolna: {
    backgroundColor: '#f1c6a7',
  },
  naglowekKarty: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgeZrodlo: {
    fontSize: 12,
    fontFamily: 'common font',
    fontWeight: 'bold',
    color: '#3a0e00',
    backgroundColor: 'rgba(255,255,255,0.6)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  szczegolyKarty: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  metaTekst: {
    fontSize: 13,
    fontFamily: 'common font',
    color: '#333',
  },
  agendaText: {
    fontSize: 17,
    fontWeight: '600',
    fontFamily: 'common font',
    color: '#140602',
    flexShrink: 1,
    marginRight: 8,
  },
  wykonaneTekst: {
    textDecorationLine: 'line-through',
    opacity: 0.6,
  },
});