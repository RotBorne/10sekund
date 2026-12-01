import { StatusBar } from 'expo-status-bar';
import { StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  ScrollView, 
  Platform, 
  SectionList } from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import Sidebar from "./sidebar";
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

const czyZadaniePasujeDoDnia = (zadanie, dataDniaObj) => {
  if (!zadanie.data || zadanie.data === 'Brak') return false;

  const [dz, m, r] = zadanie.data.split('.');
  const dataStartuObj = new Date(`${r}-${m}-${dz}`);
  dataStartuObj.setHours(0, 0, 0, 0);

  if (dataDniaObj < dataStartuObj) return false;

  const typ = zadanie.typPowtarzania || 'jednorazowe';

  if (typ === 'jednorazowe') {
    return zadanie.data === formatujDateNaPL(dataDniaObj);
  }
  if (typ === 'codziennie') {
    return true;
  }
  if (typ === 'co_ile_dni') {
    const interwal = parseInt(zadanie.interwalDni, 10);
    if (!interwal || interwal <= 0) return false;
    const roznicaCzasu = dataDniaObj - dataStartuObj;
    const roznicaDni = Math.round(roznicaCzasu / (1000 * 60 * 60 * 24));
    return roznicaDni >= 0 && roznicaDni % interwal === 0;
  }
  if (typ === 'dni_tygodnia') {
    const nazwyDni = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
    const nazwaDniaDnia = nazwyDni[dataDniaObj.getDay()];
    return zadanie.dniTygodnia && zadanie.dniTygodnia.includes(nazwaDniaDnia);
  }

  return false;
};

export default function Harmonogram({ navigation, route }) {
  const currentUser = route?.params?.user || getSessionUser();
  const idUzytkownika = currentUser?.id_uzytkownika || route?.params?.id_uzytkownika || 1;
  const kodRodziny = currentUser?.kod_rodziny || 'brak_kodu';

  const storage_zadania = `@moje-zadania-${idUzytkownika}`;
  const storage_wspolne = `@wspolne-zadania-${kodRodziny}`;

  const [ifopen, setifopen] = useState(false);
  const [sekcjeDanych, setSekcjeDanych] = useState([]);

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  const NazwyMiesiecy = {
    '01': 'Styczeń',
    '02': 'Luty',
    '03': 'Marzec',
    '04': 'Kwiecień',
    '05': 'Maj',
    '06': 'Czerwiec',
    '07': 'Lipiec',
    '08': 'Sierpień',
    '09': 'Wrzesień',
    '10': 'Październik',
    '11': 'Listopad',
    '12': 'Grudzień',
  };

  useEffect(() => {
    const pobierzWszystkieZadaniaHarmonogramu = async () => {
      try {
        const [zapisaneIndywidualne, zapisaneWspolne] = await Promise.all([
          AsyncStorage.getItem(storage_zadania),
          AsyncStorage.getItem(storage_wspolne)
        ]);

        let wszystkie = [];
        if (zapisaneIndywidualne !== null) {
          wszystkie = [...wszystkie, ...JSON.parse(zapisaneIndywidualne)];
        }
        if (zapisaneWspolne !== null) {
          wszystkie = [...wszystkie, ...JSON.parse(zapisaneWspolne)];
        }

        const przefiltrowane = wszystkie.filter(zadanie => zadanie.czyWKalendarzu === true);
        const pogrupowane = generujHarmonogramCykliczny(przefiltrowane);
        setSekcjeDanych(pogrupowane);
      } catch (error) {
        console.error("Błąd podczas pobierania zadań harmonogramu:", error);
      }
    };
    pobierzWszystkieZadaniaHarmonogramu();
  }, [storage_zadania, storage_wspolne]);

  const generujHarmonogramCykliczny = (zadania) => {
    if (zadania.length === 0) return [];

    const dzienneMapy = {};
    const dzisiaj = new Date();
    dzisiaj.setHours(0, 0, 0, 0);

    // Generujemy harmonogram na 60 dni do przodu
    for (let i = 0; i < 60; i++) {
      const bierzacyDzien = new Date(dzisiaj);
      bierzacyDzien.setDate(dzisiaj.getDate() + i);
      const dataStr = formatujDateNaPL(bierzacyDzien);

      zadania.forEach((zadanie) => {
        if (czyZadaniePasujeDoDnia(zadanie, bierzacyDzien)) {
          if (!dzienneMapy[dataStr]) {
            dzienneMapy[dataStr] = [];
          }
          if (!dzienneMapy[dataStr].some(z => z.id === zadanie.id)) {
            dzienneMapy[dataStr].push({ 
              ...zadanie, 
              data: dataStr,
              unikalnyIdDnia: `${zadanie.id}-${dataStr}` 
            });
          }
        }
      });
    }

    const posortowaneDaty = Object.keys(dzienneMapy).sort((a, b) => {
      const dataA = a.split('.').reverse().join('');
      const dataB = b.split('.').reverse().join('');
      return dataA.localeCompare(dataB);
    });

    const mapkaMiesiecy = {};

    posortowaneDaty.forEach((dataStr) => {
      const czesci = dataStr.split('.');
      const numerMiesiaca = czesci[1];
      const rok = czesci[2];
      const nazwaMiesiaca = NazwyMiesiecy[numerMiesiaca] || 'Miesiąc';
      const kluczMiesiaca = `${nazwaMiesiaca} ${rok}`;

      if (!mapkaMiesiecy[kluczMiesiaca]) {
        mapkaMiesiecy[kluczMiesiaca] = [];
      }

      dzienneMapy[dataStr].forEach((zadanie) => {
        mapkaMiesiecy[kluczMiesiaca].push(zadanie);
      });
    });

    return Object.keys(mapkaMiesiecy).map((miesiac) => ({
      title: miesiac,
      data: mapkaMiesiecy[miesiac],
    }));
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
          <Text style={styles.blackHeaderText}>Harmonogram</Text>
          <TouchableOpacity style={styles.buttonR} onPress={() => navigation.navigate('Kalendarz')}>
            <Text style={styles.normalText}>Przełącz w tryb kalendarza</Text>
          </TouchableOpacity>

          <SectionList
            sections={sekcjeDanych}
            keyExtractor={(item) => item.unikalnyIdDnia}
            style={{ width: '100%' }}
            renderSectionHeader={({ section: { title } }) => (
              <Text style={styles.section}>---{title}---</Text>
            )}
            renderItem={({ item, index, section }) => {
              const czyPokazacDzien = index === 0 || section.data[index - 1].data !== item.data;
              const samDzien = item.data && item.data.includes('.') ? item.data.split('.')[0] : item.data;

              return (
                <View style={styles.sectionBorder}>
                  <Text style={styles.day}>
                    {czyPokazacDzien ? samDzien : ''}
                  </Text>
                  <Text style={styles.item}>{item.text}</Text>
                </View>
              );
            }}
            ListEmptyComponent={
              <Text style={styles.normalText}>Brak zadań w kalendarzu.</Text>
            }
          />
        </View>

        {ifopen ? <Sidebar navigation={navigation} onClose={() => setifopen(false)}/> : null}
        <StatusBar style="auto" />     
      </View> 
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // --- GŁÓWNY UKŁAD ---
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
  },

  // --- NAGŁÓWEK ---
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
    marginBottom: 10,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
  },

  // --- TEKSTY ---
  normalText: {    
    fontSize: 22,
    color: 'white',
    fontFamily: 'common font',
    textAlign: 'left',
  },
  normalTextMenu: {    
    fontSize: 22,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'left',
  },

  // --- PRZYCISKI ---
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
  buttonR: {
    backgroundColor: '#3a0e00bb',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 5,
    margin: 5,
    shadowColor: 'black',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },

  // --- SEKCJE I ELEMENTY HARMONOGRAMU ---
  section: {
    fontSize: 30,    
    fontWeight: 'bold',
    color: 'black',
    padding: 10,
    margin: 10,
    alignContent: 'center',
  },
  item: {
    fontSize: 20,
    fontFamily: 'common font',
    margin: 10,
    padding: 10,
  },
  day: {
    fontWeight: 'bold',
    fontSize: 30,
    marginBottom: 10,
    color: '#b13333b4',
    fontFamily: 'common font',
    alignContent: 'flex-start',
    minWidth: 40,
    marginRight: 10,
  },
  sectionBorder: {
    borderWidth: 2,
    borderStyle: 'solid',
    borderRadius: 20,
    borderColor: '#6406066b',
    backgroundColor: '#a542141f',
    flexDirection: 'row',
    margin: 10,
  },
});