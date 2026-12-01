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
import Checkbox from 'expo-checkbox';
import Sidebar from '../scene/sidebar';
import { getSessionUser } from './session';

const API_URL = Platform.OS === 'web'
  ? 'http://localhost:5000'
  : 'http://10.0.2.2:5000';

const formatujDateNaPL = (d) => {
  const dzien = String(d.getDate()).padStart(2, '0');
  const miesiac = String(d.getMonth() + 1).padStart(2, '0');
  const rok = d.getFullYear();
  return `${dzien}.${miesiac}.${rok}`;
};

const formatujDateDoBazy = (d) => {
  const rok = d.getFullYear();
  const miesiac = String(d.getMonth() + 1).padStart(2, '0');
  const dzien = String(d.getDate()).padStart(2, '0');
  return `${rok}-${miesiac}-${dzien}`;
};

const pobierzPoczatekTygodnia = (data) => {
  const d = new Date(data);
  d.setHours(0, 0, 0, 0);
  const dzienTygodnia = d.getDay();
  const roznica = d.getDate() - dzienTygodnia + (dzienTygodnia === 0 ? -6 : 1);
  return new Date(d.getFullYear(), d.getMonth(), roznica);
};

const parsujDatePL = (dataStr) => {
  if (!dataStr || dataStr === 'Brak') return null;
  const parts = dataStr.split('.');
  if (parts.length !== 3) return null;
  const dzien = parseInt(parts[0], 10);
  const miesiac = parseInt(parts[1], 10) - 1;
  const rok = parseInt(parts[2], 10);
  if (Number.isNaN(dzien) || Number.isNaN(miesiac) || Number.isNaN(rok)) return null;
  return new Date(rok, miesiac, dzien);
};

const obliczAktualnegoWykonawceNaDzien = (item, docelowaDataObj, domyslnaListaCzlonkow) => {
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

  const dzis = new Date(docelowaDataObj);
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

const czyZadaniePasujeDoDnia = (zadanie, dataDniaObj) => {
  const dataStartuObj = parsujDatePL(zadanie.data);
  if (!dataStartuObj) return false;

  const dzienStartu = new Date(dataStartuObj);
  dzienStartu.setHours(0, 0, 0, 0);

  const dzienDocelowy = new Date(dataDniaObj);
  dzienDocelowy.setHours(0, 0, 0, 0);

  if (dzienDocelowy < dzienStartu) return false;

  const typ = zadanie.typPowtarzania || 'jednorazowe';

  if (typ === 'jednorazowe') {
    return dzienDocelowy.getTime() === dzienStartu.getTime();
  }

  if (typ === 'codziennie') {
    return true;
  }

  if (typ === 'co_tydzien') {
    const roznicaDni = Math.round((dzienDocelowy - dzienStartu) / (1000 * 60 * 60 * 24));
    return roznicaDni >= 0 && roznicaDni % 7 === 0;
  }

  if (typ === 'co_ile_dni') {
    const interwal = parseInt(zadanie.interwalDni, 10);
    if (!interwal || interwal <= 0) return false;
    const roznicaDni = Math.round((dzienDocelowy - dzienStartu) / (1000 * 60 * 60 * 24));
    return roznicaDni >= 0 && roznicaDni % interwal === 0;
  }

  if (typ === 'dni_tygodnia') {
    const nazwyDni = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
    const nazwaDnia = nazwyDni[dzienDocelowy.getDay()];
    return Array.isArray(zadanie.dniTygodnia) && zadanie.dniTygodnia.includes(nazwaDnia);
  }

  return false;
};

export default function Kalendarz({ navigation, route }) {
  const currentUser = route?.params?.user || getSessionUser();
  const idUzytkownika = currentUser?.id_uzytkownika || route?.params?.id_uzytkownika || 1;
  const kodRodziny = currentUser?.kod_rodziny || 'brak_kodu';

  const storage_zadania = `@moje-zadania-${idUzytkownika}`;
  const storage_wspolne = `@wspolne-zadania-${kodRodziny}`;
  const storage_czlonkowie = `@rodzina-czlonkowie-${kodRodziny}`;

  const [ifopen, setifopen] = useState(false);
  const [zadaniaKalendarza, setZadaniaKalendarza] = useState([]);
  const [listaCzlonkow, setListaCzlonkow] = useState([]);
  const [poczatekTygodnia, setPoczatekTygodnia] = useState(pobierzPoczatekTygodnia(new Date()));

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  const pobierzWszystkieZadaniaKalendarza = useCallback(async () => {
    try {
      const [zapisaneIndywidualne, zapisaneWspolne, zapisaniCzlonkowie] = await Promise.all([
        AsyncStorage.getItem(storage_zadania),
        AsyncStorage.getItem(storage_wspolne),
        AsyncStorage.getItem(storage_czlonkowie),
      ]);

      if (zapisaniCzlonkowie) {
        setListaCzlonkow(JSON.parse(zapisaniCzlonkowie));
      }

      let wszystkie = [];
      if (zapisaneIndywidualne !== null) {
        const prywatne = JSON.parse(zapisaneIndywidualne).map((z) => ({
          ...z,
          isWspolne: false,
          czyWKalendarzu: z.czyWKalendarzu ?? true,
        }));
        wszystkie = [...wszystkie, ...prywatne];
      }
      if (zapisaneWspolne !== null) {
        const wspolne = JSON.parse(zapisaneWspolne).map((z) => ({
          ...z,
          isWspolne: true,
          czyWKalendarzu: z.czyWKalendarzu ?? true,
        }));
        wszystkie = [...wszystkie, ...wspolne];
      }

      const przefiltrowane = wszystkie.filter((zadanie) => zadanie.czyWKalendarzu !== false);
      setZadaniaKalendarza(przefiltrowane);
    } catch (error) {
      console.error('Błąd podczas pobierania zadań kalendarza:', error);
    }
  }, [storage_zadania, storage_wspolne, storage_czlonkowie]);

  useEffect(() => {
    pobierzWszystkieZadaniaKalendarza();
  }, [pobierzWszystkieZadaniaKalendarza]);

  useEffect(() => {
    if (!navigation?.addListener) return;
    const unsubscribe = navigation.addListener('focus', () => {
      pobierzWszystkieZadaniaKalendarza();
    });
    return unsubscribe;
  }, [navigation, pobierzWszystkieZadaniaKalendarza]);

  const przelaczWykonaneWKalendarzu = async (item, dzienObj, nowyStan) => {
    if (!item.isWspolne) return;

    const dataWyswietlana = dzienObj.displayDate;
    const bazoweId = item.oryginalneId || item.id;

    const zapisaneWspolne = await AsyncStorage.getItem(storage_wspolne);
    if (zapisaneWspolne) {
      let listaWspolnych = JSON.parse(zapisaneWspolne);
      const czyIstniejeWspolne = listaWspolnych.some((z) => z.id === bazoweId);

      if (czyIstniejeWspolne) {
        listaWspolnych = listaWspolnych.map((zadanie) => {
          if (zadanie.id === bazoweId) {
            const wykorDni = zadanie.wykonaneDni || {};
            return {
              ...zadanie,
              wykonaneDni: { ...wykorDni, [dataWyswietlana]: nowyStan },
            };
          }
          return zadanie;
        });
        await AsyncStorage.setItem(storage_wspolne, JSON.stringify(listaWspolnych));

        if (nowyStan && item.id_zadania) {
          try {
            await fetch(`${API_URL}/api/wykonania`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                id_zadania: item.id_zadania,
                id_uzytkownika: idUzytkownika,
                data_wykonania: dzienObj.isoDate,
              }),
            });
          } catch (err) {
            console.error('Błąd synchronizacji z tabelą czas_wykonania:', err);
          }
        }

        pobierzWszystkieZadaniaKalendarza();
      }
    }
  };

  const dniTygodniaNazwy = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];
  const dniTygodnia = dniTygodniaNazwy.map((nazwa, index) => {
    const d = new Date(poczatekTygodnia);
    d.setDate(poczatekTygodnia.getDate() + index);
    return {
      nazwa,
      objDate: new Date(d),
      isoDate: formatujDateDoBazy(d),
      displayDate: formatujDateNaPL(d),
    };
  });

  const koniecTygodnia = new Date(poczatekTygodnia);
  koniecTygodnia.setDate(koniecTygodnia.getDate() + 6);
  const zakresEtykieta = `${formatujDateNaPL(poczatekTygodnia).slice(0, 5)} - ${formatujDateNaPL(koniecTygodnia).slice(0, 5)}`;

  const poprzedniTydzien = () => {
    const nowaData = new Date(poczatekTygodnia);
    nowaData.setDate(nowaData.getDate() - 7);
    setPoczatekTygodnia(nowaData);
  };

  const nastepnyTydzien = () => {
    const nowaData = new Date(poczatekTygodnia);
    nowaData.setDate(nowaData.getDate() + 7);
    setPoczatekTygodnia(nowaData);
  };

  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }

  return (
    <ScrollView>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.menuButton} onPress={() => setifopen(true)}>
            <Text style={styles.normalTextMenu}>=</Text>
          </TouchableOpacity>
          <Text style={styles.whiteHeaderText}> Co Kto?</Text>
        </View>

        <View style={styles.body}>
          <Text style={styles.blackHeaderText}>Kalendarz</Text>

          <View style={styles.tydzienPasek}>
            <TouchableOpacity onPress={poprzedniTydzien} style={{ paddingHorizontal: 15 }}>
              <Text style={styles.strzalkaText}>◀</Text>
            </TouchableOpacity>
            <Text style={styles.zakresText}>{zakresEtykieta}</Text>
            <TouchableOpacity onPress={nastepnyTydzien} style={{ paddingHorizontal: 15 }}>
              <Text style={styles.strzalkaText}>▶</Text>
            </TouchableOpacity>
          </View>

          {dniTygodnia.map((dzien) => {
            const zadaniaDlaDnia = zadaniaKalendarza.filter((z) =>
              czyZadaniePasujeDoDnia(z, dzien.objDate)
            );

            return (
              <View key={dzien.isoDate} style={styles.dzienBox}>
                <View style={styles.dzienNagłówek}>
                  <Text style={styles.dzienNazwa}>{dzien.nazwa}</Text>
                  <Text style={styles.dzienData}>{dzien.displayDate}</Text>
                </View>

                {zadaniaDlaDnia.length === 0 ? (
                  <Text style={styles.brakZadanText}>Brak zadań</Text>
                ) : (
                  zadaniaDlaDnia.map((zadanie, idx) => {
                    const czyWykonane = zadanie.wykonaneDni ? !!zadanie.wykonaneDni[dzien.displayDate] : false;

                    let wykonawcaWDniu = '';
                    if (zadanie.isWspolne && zadanie.czyRotowac) {
                      const aktualnaOsoba = obliczAktualnegoWykonawceNaDzien(zadanie, dzien.objDate, listaCzlonkow);
                      if (aktualnaOsoba) {
                        wykonawcaWDniu = aktualnaOsoba.startsWith('@') ? aktualnaOsoba : `@${aktualnaOsoba}`;
                      }
                    } else if (zadanie.isWspolne && zadanie.uczestnicy && zadanie.uczestnicy.length > 0) {
                      wykonawcaWDniu = zadanie.uczestnicy.map((u) => (u.startsWith('@') ? u : `@${u}`)).join(', ');
                    }

                    return (
                      <View key={`${zadanie.id}-${idx}`} style={styles.zadanieWiersz}>
                        {zadanie.isWspolne && (
                          <Checkbox
                            style={styles.checkboxStyle}
                            value={czyWykonane}
                            onValueChange={(val) => przelaczWykonaneWKalendarzu(zadanie, dzien, val)}
                            color={czyWykonane ? '#4e1f08de' : undefined}
                          />
                        )}
                        <Text
                          style={[
                            styles.zadanieTresc,
                            czyWykonane && zadanie.isWspolne && { textDecorationLine: 'line-through', color: '#777' },
                          ]}
                        >
                          {zadanie.text}
                        </Text>
                        {wykonawcaWDniu ? (
                          <Text style={styles.autorTekstSzary}>{wykonawcaWDniu}</Text>
                        ) : null}
                      </View>
                    );
                  })
                )}
              </View>
            );
          })}
        </View>
      </View>

      {ifopen ? <Sidebar navigation={navigation} onClose={() => setifopen(false)} /> : null}
      <StatusBar style="auto" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    minHeight: 800,
  },
  body: {
    flex: 1,
    backgroundColor: '#f1d1b7',
    alignItems: 'center',
    justifyContent: 'flex-start',
    minHeight: 500,
    paddingBottom: 30,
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
  whiteHeaderText: {
    flex: 1,
    fontWeight: 'bold',
    fontSize: 36,
    color: 'white',
    fontFamily: 'common font',
    textAlign: 'center',
  },
  blackHeaderText: {
    width: '100%',
    fontWeight: 'bold',
    fontSize: 40,
    marginBottom: 5,
    marginTop: 10,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
  },
  normalTextMenu: {
    fontSize: 22,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'left',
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
  tydzienPasek: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  strzalkaText: {
    fontSize: 24,
    color: 'black',
    fontFamily: 'common font',
  },
  zakresText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: 'black',
    fontFamily: 'common font',
  },
  dzienBox: {
    width: '92%',
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: '#313131',
    borderRadius: 4,
    marginVertical: 5,
    padding: 10,
  },
  dzienNagłówek: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#ccc',
    paddingBottom: 4,
    marginBottom: 6,
  },
  dzienNazwa: {
    fontSize: 22,
    fontWeight: 'bold',
    color: 'black',
    fontFamily: 'common font',
  },
  dzienData: {
    fontSize: 20,
    color: 'black',
    fontFamily: 'common font',
  },
  brakZadanText: {
    fontSize: 18,
    color: '#666',
    fontFamily: 'common font',
    paddingVertical: 2,
  },
  zadanieWiersz: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  checkboxStyle: {
    width: 22,
    height: 22,
    marginRight: 8,
  },
  zadanieTresc: {
    fontSize: 20,
    color: 'black',
    fontFamily: 'common font',
    flex: 1,
  },
  autorTekstSzary: {
    fontSize: 18,
    color: '#888888',
    fontFamily: 'common font',
    textAlign: 'right',
    marginLeft: 10,
  },
});