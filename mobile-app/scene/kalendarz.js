import { StatusBar } from 'expo-status-bar';
import { StyleSheet, 
    Text, 
    View, 
    TouchableOpacity, 
    ScrollView } from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Sidebar from "../scene/sidebar";
import { getSessionUser } from './session';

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

const parsujDateZFormularza = (wartoscDaty) => {
  if (!wartoscDaty) return '';
  if (typeof wartoscDaty === 'string') {
    const dopasowaniePl = wartoscDaty.trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    if (dopasowaniePl) {
      return `${dopasowaniePl[3]}-${dopasowaniePl[2]}-${dopasowaniePl[1]}`;
    }
    const dopasowanieIso = wartoscDaty.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    if (dopasowanieIso) {
      return dopasowanieIso[1];
    }
  }
  const d = new Date(wartoscDaty);
  if (Number.isNaN(d.getTime())) return '';
  return formatujDateDoBazy(d);
};

const pobierzPoczatekTygodnia = (data) => {
  const d = new Date(data);
  const dzienTygodnia = d.getDay();
  const roznica = d.getDate() - dzienTygodnia + (dzienTygodnia === 0 ? -6 : 1);
  return new Date(d.setDate(roznica));
};

// Pomocnicza funkcja sprawdzająca czy zadanie cykliczne przypada na dany dzień
const czyZadaniePasujeDoDnia = (zadanie, dataDniaObj, isoDataDnia) => {
  if (!zadanie.data || zadanie.data === 'Brak') return false;

  // Konwersja daty startowej zadania na obiekt Date
  const [dz, m, r] = zadanie.data.split('.');
  const dataStartuObj = new Date(`${r}-${m}-${dz}`);

  // Jeśli dzień kalendarzowy jest wcześniejszy niż start zadania, pomijamy
  if (dataDniaObj < dataStartuObj) return false;

  const typ = zadanie.typPowtarzania || 'jednorazowe';

  if (typ === 'jednorazowe') {
    return zadanie.data === formatujDateNaPL(dataDniaObj);
  }

  if (typ === 'codziennie') {
    return true; // od daty startu w każda kolejna data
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

export default function Kalendarz({ navigation, route }) {
  const currentUser = route?.params?.user || getSessionUser();
  const idUzytkownika = currentUser?.id_uzytkownika || route?.params?.id_uzytkownika || 1;
  const kodRodziny = currentUser?.kod_rodziny || 'brak_kodu';

  const storage_zadania = `@moje-zadania-${idUzytkownika}`;
  const storage_wspolne = `@wspolne-zadania-${kodRodziny}`;

  const [ifopen, setifopen] = useState(false);
  const [zadaniaKalendarza, setZadaniaKalendarza] = useState([]);
  const [poczatekTygodnia, setPoczatekTygodnia] = useState(pobierzPoczatekTygodnia(new Date()));

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  useEffect(() => {
    const pobierzWszystkieZadaniaKalendarza = async () => {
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
        setZadaniaKalendarza(przefiltrowane);
      } catch (error) {
        console.error("Błąd podczas pobierania zadań kalendarza:", error);
      }
    };
    pobierzWszystkieZadaniaKalendarza();
  }, [storage_zadania, storage_wspolne]);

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
          <TouchableOpacity style={styles.buttonR} onPress={() => navigation.navigate('Harmonogram')}>
            <Text style={styles.normalText}>Przełącz w tryb harmonogramu</Text>
          </TouchableOpacity>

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
              czyZadaniePasujeDoDnia(z, dzien.objDate, dzien.isoDate)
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
                  zadaniaDlaDnia.map((zadanie, idx) => (
                    <View key={`${zadanie.id}-${idx}`} style={styles.zadanieWiersz}>
                      <Text style={styles.zadanieTresc}>• {zadanie.text}</Text>
                    </View>
                  ))
                )}
              </View>
            );
          })} 
        </View>  
      </View> 

      {ifopen ? <Sidebar navigation={navigation} onClose={() => setifopen(false)}/> : null}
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
    paddingVertical: 3,
  },
  zadanieTresc: {
    fontSize: 20,
    color: 'black',
    fontFamily: 'common font',
  },
});