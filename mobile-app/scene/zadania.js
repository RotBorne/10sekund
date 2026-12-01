import { StatusBar } from 'expo-status-bar';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  Platform,
  FlatList,
  Button,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Checkbox from 'expo-checkbox';

import Sidebar from '../scene/sidebar';
import { getSessionUser } from './session';

const API_URL = Platform.OS === 'web'
  ? 'http://localhost:5000'
  : 'http://10.0.2.2:5000';

const pokazKomunikat = (tytul, tresc) => {
  if (Platform.OS === 'web') {
    window.alert(`${tytul}: ${tresc}`);
  } else {
    Alert.alert(tytul, tresc);
  }
};

const walidujDate = (dataStr) => {
  if (!dataStr || dataStr.trim() === '') return true;

  const regex = /^(\d{2})\.(\d{2})\.(\d{4})$/;
  const match = dataStr.match(regex);
  if (!match) return false;

  const dzien = parseInt(match[1], 10);
  const miesiac = parseInt(match[2], 10);
  const rok = parseInt(match[3], 10);

  if (miesiac < 1 || miesiac > 12) return false;
  if (rok < 1900 || rok > 2100) return false;

  const dniWMiesiacy = [31, (rok % 4 === 0 && rok % 100 !== 0) || (rok % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (dzien < 1 || dzien > dniWMiesiacy[miesiac - 1]) return false;

  return true;
};

const parsujDatePL = (dataStr) => {
  if (!dataStr || dataStr === 'Brak') return null;
  const parts = dataStr.split('.');
  if (parts.length !== 3) return null;
  return new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
};

const obliczAktualnegoWykonawce = (item, domyslnaListaCzlonkow) => {
  const pula = (item.uczestnicy && item.uczestnicy.length > 0)
    ? item.uczestnicy
    : (domyslnaListaCzlonkow.length > 0 ? domyslnaListaCzlonkow : ['Domownicy']);

  if (!pula || pula.length === 0) return null;
  if (pula.length === 1) return pula[0];

  const przesuniecie = item.przesuniecieRotacji || 0;
  const start = parsujDatePL(item.data);

  if (!start || item.typPowtarzania === 'jednorazowe') {
    const idx = ((przesuniecie % pula.length) + pula.length) % pula.length;
    return pula[idx];
  }

  const dzis = new Date();
  dzis.setHours(0, 0, 0, 0);
  start.setHours(0, 0, 0, 0);

  const msWDniu = 1000 * 60 * 60 * 24;
  const roznicaDni = Math.floor((dzis - start) / msWDniu);

  if (roznicaDni < 0) {
    const idx = ((przesuniecie % pula.length) + pula.length) % pula.length;
    return pula[idx];
  }

  let liczbaWystapien = 0;

  if (item.typPowtarzania === 'codziennie') {
    liczbaWystapien = roznicaDni;
  } else if (item.typPowtarzania === 'co_tydzien') {
    liczbaWystapien = Math.floor(roznicaDni / 7);
  } else if (item.typPowtarzania === 'co_ile_dni') {
    const interwal = Math.max(1, parseInt(item.interwalDni, 10) || 1);
    liczbaWystapien = Math.floor(roznicaDni / interwal);
  } else if (item.typPowtarzania === 'dni_tygodnia' && Array.isArray(item.dniTygodnia) && item.dniTygodnia.length > 0) {
    const mapaDni = {
      'Niedziela': 0,
      'Poniedziałek': 1,
      'Wtorek': 2,
      'Środa': 3,
      'Czwartek': 4,
      'Piątek': 5,
      'Sobota': 6,
    };
    const wybraneNumeryDni = item.dniTygodnia.map((d) => mapaDni[d]);

    let licznik = 0;
    const tempDate = new Date(start);
    while (tempDate < dzis) {
      if (wybraneNumeryDni.includes(tempDate.getDay())) {
        licznik++;
      }
      tempDate.setDate(tempDate.getDate() + 1);
    }
    liczbaWystapien = licznik;
  }

  const indeks = (((liczbaWystapien + przesuniecie) % pula.length) + pula.length) % pula.length;
  return pula[indeks];
};

const pobierzNazwePowtarzania = (typPowtarzania, interwalDni) => {
  if (typPowtarzania === 'codziennie') return 'Codziennie';
  if (typPowtarzania === 'co_tydzien') return 'Co tydzień';
  if (typPowtarzania === 'co_ile_dni') {
    return interwalDni.trim() ? `Co ${interwalDni.trim()} dni` : 'Co X dni';
  }
  if (typPowtarzania === 'dni_tygodnia') return 'Dni tygodnia';
  return 'Jednorazowe';
};

export default function ZadaniaWspolne({ navigation, route }) {
  const currentUser = route?.params?.user || getSessionUser();
  const kodRodziny = currentUser?.kod_rodziny || 'brak_kodu';

  const storage_zadania = `@wspolne-zadania-${kodRodziny}`;
  const storage_czlonkowie = `@rodzina-czlonkowie-${kodRodziny}`;

  const [ifopen, setifopen] = useState(false);
  const [openAdd, setOpenAdd] = useState(false);
  const [zadania, setZadania] = useState([]);
  const [listaCzlonkow, setListaCzlonkow] = useState([]);

  const [rozwinieteId, setRozwinieteId] = useState(null);
  const [edytowaneId, setEdytowaneId] = useState(null);

  const [text, setText] = useState('');
  const [dataZadania, setDataZadania] = useState('');
  const [typPowtarzania, setTypPowtarzania] = useState('jednorazowe');
  const [interwalDni, setInterwalDni] = useState('');
  const [czyRotowac, setCzyRotowac] = useState(false);
  const [wybraneDniTygodnia, setWybraneDniTygodnia] = useState({
    Poniedziałek: false,
    Wtorek: false,
    Środa: false,
    Czwartek: false,
    Piątek: false,
    Sobota: false,
    Niedziela: false,
  });
  const [wybraniUczestnicy, setWybraniUczestnicy] = useState({});

  const dniTygodniaLista = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];

  const przelaczDzieńTygodnia = (dzien) => {
    setWybraneDniTygodnia((prev) => ({
      ...prev,
      [dzien]: !prev[dzien],
    }));
  };

  const przelaczUczestnika = (osoba) => {
    setWybraniUczestnicy((prev) => ({
      ...prev,
      [osoba]: !prev[osoba],
    }));
  };

  const przesunRotacje = (id) => {
    setZadania((poprzednie) => {
      const nowaLista = poprzednie.map((zadanie) => {
        if (zadanie.id === id) {
          return {
            ...zadanie,
            przesuniecieRotacji: (zadanie.przesuniecieRotacji || 0) + 1,
          };
        }
        return zadanie;
      });
      szybkiZapis(nowaLista);
      return nowaLista;
    });
  };

  const usunZadanie = (id) => {
    setZadania((poprzednie) => {
      const nowaLista = poprzednie.filter((zadanie) => zadanie.id !== id);
      szybkiZapis(nowaLista);
      return nowaLista;
    });
    if (rozwinieteId === id) {
      setRozwinieteId(null);
    }
  };

  const otworzDodawanie = () => {
    setEdytowaneId(null);
    setText('');
    setDataZadania('');
    setTypPowtarzania('jednorazowe');
    setInterwalDni('');
    setCzyRotowac(false);
    setWybraneDniTygodnia({
      Poniedziałek: false, Wtorek: false, Środa: false, Czwartek: false, Piątek: false, Sobota: false, Niedziela: false,
    });
    setWybraniUczestnicy({});
    setOpenAdd(true);
  };

  const otworzEdycje = (item) => {
    setEdytowaneId(item.id);
    setText(item.text);
    setDataZadania(item.data && item.data !== 'Brak' ? item.data : '');
    setTypPowtarzania(item.typPowtarzania || 'jednorazowe');
    setInterwalDni(item.interwalDni || '');
    setCzyRotowac(!!item.czyRotowac);

    const noweDni = {
      Poniedziałek: false, Wtorek: false, Środa: false, Czwartek: false, Piątek: false, Sobota: false, Niedziela: false,
    };
    if (item.dniTygodnia && Array.isArray(item.dniTygodnia)) {
      item.dniTygodnia.forEach((dzien) => {
        if (Object.prototype.hasOwnProperty.call(noweDni, dzien)) {
          noweDni[dzien] = true;
        }
      });
    }
    setWybraneDniTygodnia(noweDni);

    const nowicjuszeUczestnicy = {};
    if (item.uczestnicy && Array.isArray(item.uczestnicy)) {
      item.uczestnicy.forEach((osoba) => {
        nowicjuszeUczestnicy[osoba] = true;
      });
    }
    setWybraniUczestnicy(nowicjuszeUczestnicy);
    setOpenAdd(true);
  };

  const zapiszZadanieWBazie = async (zadanieObj, loginyDocelowe) => {
    const domyslnyLogin = currentUser?.login || currentUser?.nazwa;
    const listaLoginy = Array.isArray(loginyDocelowe) && loginyDocelowe.length > 0
      ? loginyDocelowe
      : (domyslnyLogin ? [domyslnyLogin] : []);

    if (listaLoginy.length === 0 && !currentUser?.id_uzytkownika) {
      pokazKomunikat('Uwaga', 'Brak zalogowanego użytkownika — zadanie zapisano tylko lokalnie.');
      return null;
    }

    try {
      const response = await fetch(`${API_URL}/api/zadania`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nazwa_zadania: zadanieObj.text,
          czas_powtarzania: zadanieObj.czasPowtarzania,
          loginy: listaLoginy,
          login: listaLoginy[0] || domyslnyLogin,
          id_uzytkownika: currentUser?.id_uzytkownika,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        pokazKomunikat('Błąd bazy danych', data.error || 'Nie udało się zapisać zadania w bazie.');
        return null;
      }

      return data.zadania || (data.zadanie ? [data.zadanie] : null);
    } catch (err) {
      console.error('Błąd połączenia przy zapisie zadania w bazie:', err);
      pokazKomunikat('Błąd połączenia', 'Nie udało się połączyć z serwerem (sprawdź czy działa node server.js na porcie 5000).');
      return null;
    }
  };

  const dodajLubEdytujZadanie = async () => {
    if (text.trim() === '') {
      pokazKomunikat('Błąd', 'Treść zadania nie może być pusta.');
      return;
    }

    let finalnaData = dataZadania.trim();
    if (finalnaData === '') {
      const dzisiejsza = new Date();
      const dzien = String(dzisiejsza.getDate()).padStart(2, '0');
      const miesiac = String(dzisiejsza.getMonth() + 1).padStart(2, '0');
      const rok = dzisiejsza.getFullYear();
      finalnaData = `${dzien}.${miesiac}.${rok}`;
    } else if (!walidujDate(finalnaData)) {
      pokazKomunikat('Błąd', 'Wpisz poprawna date');
      return;
    }

    const aktywneDni = Object.keys(wybraneDniTygodnia).filter((dzien) => wybraneDniTygodnia[dzien]);
    const wybraniLista = Object.keys(wybraniUczestnicy).filter((osoba) => wybraniUczestnicy[osoba]);

    const pulaOsob = wybraniLista.length > 0 ? wybraniLista : listaCzlonkow;
    const aktywnaRotacja = typPowtarzania !== 'jednorazowe' && czyRotowac;

    if (aktywnaRotacja && pulaOsob.length < 2) {
      pokazKomunikat('Błąd', 'Aby włączyć rotację, rodzina lub zaznaczeni uczestnicy muszą liczyć co najmniej 2 osoby.');
      return;
    }

    const nazwaPowtarzania = pobierzNazwePowtarzania(typPowtarzania, interwalDni);

    if (edytowaneId !== null) {
      setZadania((poprzednie) => {
        const nowaLista = poprzednie.map((zadanie) => {
          if (zadanie.id === edytowaneId) {
            return {
              ...zadanie,
              text: text.trim(),
              data: finalnaData,
              typPowtarzania,
              czasPowtarzania: nazwaPowtarzania,
              interwalDni: interwalDni.trim(),
              dniTygodnia: aktywneDni,
              uczestnicy: wybraniLista,
              czyRotowac: aktywnaRotacja,
            };
          }
          return zadanie;
        });
        szybkiZapis(nowaLista);
        return nowaLista;
      });
    } else {
      const domyslnyLogin = currentUser?.login || currentUser?.nazwa || 'Użytkownik';
      const osobyDoZapisu = aktywnaRotacja
        ? pulaOsob
        : (wybraniLista.length > 0 ? wybraniLista : [domyslnyLogin]);

      const noweZadanie = {
        text: text.trim(),
        id: Math.random().toString(),
        data: finalnaData,
        czyWKalendarzu: true,
        typPowtarzania,
        czasPowtarzania: nazwaPowtarzania,
        interwalDni: interwalDni.trim(),
        dniTygodnia: aktywneDni,
        uczestnicy: wybraniLista,
        czyRotowac: aktywnaRotacja,
        przesuniecieRotacji: 0,
        dodanyPrzez: domyslnyLogin,
      };

      const zapisaneZBazy = await zapiszZadanieWBazie(noweZadanie, osobyDoZapisu);
      if (Array.isArray(zapisaneZBazy) && zapisaneZBazy.length > 0) {
        noweZadanie.id_zadania = zapisaneZBazy[0].id_zadania;
      }

      setZadania((poprzednie) => {
        const nowaLista = [noweZadanie, ...poprzednie];
        szybkiZapis(nowaLista);
        return nowaLista;
      });
    }

    setText('');
    setDataZadania('');
    setTypPowtarzania('jednorazowe');
    setInterwalDni('');
    setCzyRotowac(false);
    setWybraneDniTygodnia({
      Poniedziałek: false, Wtorek: false, Środa: false, Czwartek: false, Piątek: false, Sobota: false, Niedziela: false,
    });
    setWybraniUczestnicy({});
    setEdytowaneId(null);
    setOpenAdd(false);
  };

  useEffect(() => {
    const wczytajDane = async () => {
      try {
        const zapisaneZadania = await AsyncStorage.getItem(storage_zadania);
        if (zapisaneZadania !== null) {
          setZadania(JSON.parse(zapisaneZadania));
        } else {
          setZadania([]);
        }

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
            console.log('Brak połączenia z API, pobieram z pamięci lokalnej...', apiError);
          }
        }

        const zapisaniCzlonkowie = await AsyncStorage.getItem(storage_czlonkowie);
        if (zapisaniCzlonkowie !== null) {
          setListaCzlonkow(JSON.parse(zapisaniCzlonkowie));
        } else {
          const domyslnyUzytkownik = currentUser?.login || currentUser?.nazwa || 'Użytkownik';
          setListaCzlonkow([domyslnyUzytkownik]);
        }
      } catch (error) {
        console.error('Błąd podczas wczytywania danych wspólnych', error);
      }
    };

    wczytajDane();
  }, [storage_zadania, storage_czlonkowie, kodRodziny]);

  const szybkiZapis = async (nowaLista) => {
    try {
      await AsyncStorage.setItem(storage_zadania, JSON.stringify(nowaLista));
    } catch (error) {
      console.error('Błąd podczas zapisywania zadań!', error);
    }
  };

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }

  const posortowaneZadania = [...zadania].sort((a, b) => {
    const dataA = a.data;
    const dataB = b.data;
    if (dataA === 'Brak' || !dataA) return -1;
    if (dataB === 'Brak' || !dataB) return 1;

    const [dzA, miesA, rokA] = dataA.split('.');
    const [dzB, miesB, rokB] = dataB.split('.');
    const isoA = `${rokA || ''}${miesA || ''}${dzA || ''}`;
    const isoB = `${rokB || ''}${miesB || ''}${dzB || ''}`;
    return isoA.localeCompare(isoB);
  });

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.menuButton} onPress={() => setifopen(true)}>
          <Text style={styles.normalTextMenu}>=</Text>
        </TouchableOpacity>
        <Text style={styles.whiteHeaderText}>Kto co?</Text>
        <View style={{ width: 50, margin: 5 }} />
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={{ alignItems: 'center', width: '100%' }}>
          <Text style={styles.blackHeaderText}>Zadania</Text>
        </View>

        <TouchableOpacity onPress={otworzDodawanie} style={styles.plusButton}>
          <Text style={styles.plusButtonText}>Dodaj nowe zadanie</Text>
        </TouchableOpacity>

        <FlatList
          data={posortowaneZadania}
          keyExtractor={(item) => item.id}
          scrollEnabled={false}
          style={{ width: '100%' }}
          contentContainerStyle={{ alignItems: 'center' }}
          renderItem={({ item }) => {
            const isRozwiniete = rozwinieteId === item.id;

            const tekstPowtorzenia = item.czasPowtarzania || pobierzNazwePowtarzania(item.typPowtarzania, item.interwalDni);

            let tekstUczestnikow = 'Wszyscy';
            const aktywnyWykonawca = item.czyRotowac ? obliczAktualnegoWykonawce(item, listaCzlonkow) : null;

            if (item.czyRotowac && aktywnyWykonawca) {
              tekstUczestnikow = `🔄 ${aktywnyWykonawca.startsWith('@') ? aktywnyWykonawca : '@' + aktywnyWykonawca}`;
            } else if (item.uczestnicy && item.uczestnicy.length > 0) {
              tekstUczestnikow = item.uczestnicy.map((u) => (u.startsWith('@') ? u : `@${u}`)).join(' ');
            }

            return (
              <View style={styles.zadanieItemContainer}>
                <View style={styles.kartaZadania}>
                  <TouchableOpacity onPress={() => setRozwinieteId(isRozwiniete ? null : item.id)} style={{ width: '100%' }}>
                    <Text style={styles.kartaTytul}>
                      {item.text}
                    </Text>

                    <View style={styles.kartaDolRzad}>
                      <View style={styles.badgePowtorzenia}>
                        <Text style={styles.badgeTekst}>{tekstPowtorzenia}</Text>
                      </View>
                      <Text style={[styles.kartaUczestnicy, item.czyRotowac && { fontWeight: 'bold', color: '#4e1f08' }]}>
                        {tekstUczestnikow}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {isRozwiniete && (
                    <View style={styles.szczegoly}>
                      <Text style={styles.szczegolyTekst}>Data startu: {item.data || 'Brak'}</Text>
                      <Text style={styles.szczegolyTekst}>Dodane przez: {item.dodanyPrzez || 'Nieznany'}</Text>

                      <View style={styles.szczegolyPrzyciskiRow}>
                        <TouchableOpacity onPress={() => otworzEdycje(item)}>
                          <Text style={[styles.przyciskTekst, { color: '#1f3db8b4' }]}>Edytuj</Text>
                        </TouchableOpacity>

                        {item.czyRotowac && (
                          <TouchableOpacity onPress={() => przesunRotacje(item.id)}>
                            <Text style={[styles.przyciskTekst, { color: '#2b6e3fb4' }]}>Następna osoba</Text>
                          </TouchableOpacity>
                        )}

                        <TouchableOpacity onPress={() => usunZadanie(item.id)}>
                          <Text style={[styles.przyciskTekst, { color: '#b13333b4' }]}>Usuń</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              </View>
            );
          }}
        />

        <Modal
          transparent={true}
          visible={openAdd}
          onRequestClose={() => setOpenAdd(false)}
        >
          <ScrollView contentContainerStyle={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>
                {edytowaneId !== null ? 'Edytuj zadanie' : 'Nowe zadanie'}
              </Text>

              <TextInput
                style={styles.inputText}
                placeholder='treść zadania'
                onChangeText={(val) => setText(val)}
                value={text}
              />

              <TextInput
                style={styles.inputText}
                placeholder='data rozpoczęcia (DD.MM.RRRR)'
                onChangeText={(val) => setDataZadania(val)}
                value={dataZadania}
              />

              <Text style={[styles.normalText, { fontSize: 18, marginTop: 10 }]}>Powtarzanie:</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginVertical: 5 }}>
                <TouchableOpacity
                  style={[styles.chipButton, typPowtarzania === 'jednorazowe' && styles.chipActive]}
                  onPress={() => {
                    setTypPowtarzania('jednorazowe');
                    setCzyRotowac(false);
                  }}
                >
                  <Text style={[styles.chipText, typPowtarzania === 'jednorazowe' && styles.chipTextActive]}>Jednorazowe</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.chipButton, typPowtarzania === 'codziennie' && styles.chipActive]}
                  onPress={() => setTypPowtarzania('codziennie')}
                >
                  <Text style={[styles.chipText, typPowtarzania === 'codziennie' && styles.chipTextActive]}>Codziennie</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.chipButton, typPowtarzania === 'co_tydzien' && styles.chipActive]}
                  onPress={() => setTypPowtarzania('co_tydzien')}
                >
                  <Text style={[styles.chipText, typPowtarzania === 'co_tydzien' && styles.chipTextActive]}>Co tydzień</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.chipButton, typPowtarzania === 'co_ile_dni' && styles.chipActive]}
                  onPress={() => setTypPowtarzania('co_ile_dni')}
                >
                  <Text style={[styles.chipText, typPowtarzania === 'co_ile_dni' && styles.chipTextActive]}>Co X dni</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.chipButton, typPowtarzania === 'dni_tygodnia' && styles.chipActive]}
                  onPress={() => setTypPowtarzania('dni_tygodnia')}
                >
                  <Text style={[styles.chipText, typPowtarzania === 'dni_tygodnia' && styles.chipTextActive]}>Dni tygodnia</Text>
                </TouchableOpacity>
              </View>

              {typPowtarzania === 'co_ile_dni' && (
                <TextInput
                  style={styles.inputText}
                  placeholder='co ile dni? (np. 2)'
                  keyboardType='numeric'
                  onChangeText={(val) => setInterwalDni(val)}
                  value={interwalDni}
                />
              )}

              {typPowtarzania === 'dni_tygodnia' && (
                <View style={{ width: '100%', marginVertical: 5, paddingHorizontal: 5 }}>
                  <Text style={[styles.normalText, { fontSize: 14, textAlign: 'center', marginBottom: 5 }]}>Wybierz dni tygodnia:</Text>
                  {dniTygodniaLista.map((dzien) => (
                    <View key={dzien} style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 3, justifyContent: 'space-between', paddingHorizontal: 20 }}>
                      <Text style={{ fontSize: 16, fontFamily: 'common font' }}>{dzien}</Text>
                      <Checkbox
                        style={styles.checkboxStyle}
                        value={wybraneDniTygodnia[dzien]}
                        onValueChange={() => przelaczDzieńTygodnia(dzien)}
                        color={wybraneDniTygodnia[dzien] ? '#4e1f08de' : undefined}
                      />
                    </View>
                  ))}
                </View>
              )}

              <Text style={[styles.normalText, { fontSize: 18, marginTop: 10 }]}>Przypisz wykonawców:</Text>
              <View style={{ width: '100%', marginVertical: 5, paddingHorizontal: 5 }}>
                {listaCzlonkow.length === 0 ? (
                  <Text style={{ fontSize: 14, fontStyle: 'italic', color: '#555', textAlign: 'center', marginVertical: 5 }}>
                    Brak członków w rodzinie.
                  </Text>
                ) : (
                  listaCzlonkow.map((osoba) => (
                    <View key={osoba} style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 3, justifyContent: 'space-between', paddingHorizontal: 20 }}>
                      <Text style={{ fontSize: 16, fontFamily: 'common font' }}>{osoba}</Text>
                      <Checkbox
                        style={styles.checkboxStyle}
                        value={!!wybraniUczestnicy[osoba]}
                        onValueChange={() => przelaczUczestnika(osoba)}
                        color={wybraniUczestnicy[osoba] ? '#4e1f08de' : undefined}
                      />
                    </View>
                  ))
                )}
              </View>

              {typPowtarzania !== 'jednorazowe' && (
                <View style={styles.rotacjaBox}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={{ fontSize: 16, fontWeight: 'bold', fontFamily: 'common font' }}>
                      Rotuj wykonawców po kolei
                    </Text>
                    <Text style={{ fontSize: 12, color: '#444', fontFamily: 'common font' }}>
                      Automatycznie zmienia osobę przy każdym powtórzeniu zadania (jeśli nikogo nie zaznaczysz, rotuje wszystkich).
                    </Text>
                  </View>
                  <Checkbox
                    style={styles.checkboxStyle}
                    value={czyRotowac}
                    onValueChange={setCzyRotowac}
                    color={czyRotowac ? '#4e1f08de' : undefined}
                  />
                </View>
              )}

              <View style={styles.modalButtonsRow}>
                <Button onPress={() => setOpenAdd(false)} title='Anuluj' color='#6b3727' />
                <Button
                  onPress={dodajLubEdytujZadanie}
                  title={edytowaneId !== null ? 'Zapisz' : 'Dodaj'}
                  color='#3a0e00bb'
                />
              </View>
            </View>
          </ScrollView>
        </Modal>
      </ScrollView>

      {ifopen ? <Sidebar navigation={navigation} onClose={() => setifopen(false)} /> : null}
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    minHeight: 800,
  },
  header: {
    width: '100%',
    backgroundColor: '#4e1f08de',
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 30,
    paddingHorizontal: 5,
  },
  normalText: {
    fontSize: 22,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'left',
    marginTop: 5,
  },
  normalTextMenu: {
    fontSize: 22,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'left',
  },
  body: {
    flexGrow: 1,
    backgroundColor: '#f1d1b7',
    alignItems: 'center',
    justifyContent: 'flex-start',
    padding: 10,
  },
  whiteHeaderText: {
    fontWeight: 'bold',
    fontSize: 36,
    color: 'white',
    fontFamily: 'common font',
    textAlign: 'center',
    flex: 1,
  },
  blackHeaderText: {
    fontWeight: 'bold',
    fontSize: 40,
    marginBottom: 5,
    marginTop: 10,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
  },
  plusButton: {
    backgroundColor: '#3a0e00bb',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 5,
    marginVertical: 10,
  },
  plusButtonText: {
    fontSize: 16,
    color: 'white',
    fontFamily: 'common font',
    fontWeight: 'bold',
    textAlign: 'center',
  },
  inputText: {
    borderWidth: 2,
    borderColor: '#313131',
    fontSize: 18,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
    padding: 5,
    margin: 5,
    width: '100%',
    backgroundColor: '#fff',
  },
  menuButton: {
    fontSize: 30,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
    width: 50,
    height: 50,
    backgroundColor: '#3a0e00bb',
    alignItems: 'center',
    justifyContent: 'center',
    margin: 5,
  },
  zadanieItemContainer: {
    width: '100%',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#d3bca8',
    paddingBottom: 8,
    marginBottom: 8,
  },
  kartaZadania: {
    width: '92%',
    backgroundColor: '#ece6df',
    borderWidth: 1.5,
    borderColor: '#313131',
    borderRadius: 4,
    marginVertical: 4,
    padding: 12,
  },
  kartaTytul: {
    fontSize: 22,
    fontWeight: 'bold',
    fontFamily: 'common font',
    color: 'black',
    textAlign: 'center',
    marginBottom: 8,
  },
  kartaDolRzad: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  badgePowtorzenia: {
    borderWidth: 1,
    borderColor: '#555',
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: '#f5f0ec',
  },
  badgeTekst: {
    fontSize: 14,
    fontFamily: 'common font',
    color: '#333',
  },
  kartaUczestnicy: {
    fontSize: 15,
    fontFamily: 'common font',
    color: '#333',
    textAlign: 'right',
    maxWidth: '60%',
  },
  checkboxStyle: {
    width: 22,
    height: 22,
    marginLeft: 5,
  },
  rotacjaBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    backgroundColor: '#e5c1a4',
    borderWidth: 1,
    borderColor: '#313131',
    borderRadius: 6,
    padding: 10,
    marginTop: 10,
  },
  modalOverlay: {
    flexGrow: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  modalContent: {
    width: '85%',
    backgroundColor: '#f1d1b7',
    borderWidth: 2,
    borderColor: '#313131',
    borderRadius: 10,
    padding: 20,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    fontFamily: 'common font',
    marginBottom: 15,
    color: 'black',
  },
  modalButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginTop: 15,
  },
  szczegoly: {
    backgroundColor: '#d9d9d9',
    borderWidth: 1,
    borderColor: 'black',
    padding: 8,
    marginTop: 10,
    width: '100%',
  },
  szczegolyTekst: {
    fontSize: 16,
    fontFamily: 'common font',
    marginVertical: 2,
  },
  szczegolyPrzyciskiRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  przyciskTekst: {
    fontSize: 16,
    fontFamily: 'common font',
    fontWeight: 'bold',
    margin: 2,
  },
  chipButton: {
    backgroundColor: '#d3bca8',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 15,
    margin: 3,
    borderWidth: 1,
    borderColor: '#313131',
  },
  chipActive: {
    backgroundColor: '#4e1f08de',
  },
  chipText: {
    fontSize: 13,
    fontFamily: 'common font',
    color: 'black',
  },
  chipTextActive: {
    color: 'white',
  },
});