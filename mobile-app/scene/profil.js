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
  Switch,
  Modal,
  ScrollView,
  Alert
} from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Checkbox from 'expo-checkbox';

import Sidebar from "../scene/sidebar";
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

const pobierzPoczatekTygodnia = (data) => {
  const d = new Date(data);
  const dzienTygodnia = d.getDay();
  const roznica = d.getDate() - dzienTygodnia + (dzienTygodnia === 0 ? -6 : 1);
  return new Date(d.setDate(roznica));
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

const pobierzDatyWystapienWTYgodniu = (zadanie, poczatekTygodniaObj, koniecTygodniaObj) => {
  if (!zadanie.data || zadanie.data === 'Brak') return [];

  const [dz, m, r] = zadanie.data.split('.');
  const dataStartuObj = new Date(`${r}-${m}-${dz}`);
  if (isNaN(dataStartuObj.getTime())) return [];

  const typ = zadanie.typPowtarzania || 'jednorazowe';
  const datyWystapien = [];

  let aktualnyDzien = new Date(poczatekTygodniaObj);
  while (aktualnyDzien <= koniecTygodniaObj) {
    if (aktualnyDzien >= dataStartuObj) {
      let pasuje = false;
      if (typ === 'jednorazowe') {
        if (zadanie.data === formatujDateNaPL(aktualnyDzien)) pasuje = true;
      } else if (typ === 'codziennie') {
        pasuje = true;
      } else if (typ === 'co_ile_dni') {
        const interwal = parseInt(zadanie.interwalDni, 10);
        if (interwal > 0) {
          const roznicaDni = Math.round((aktualnyDzien - dataStartuObj) / (1000 * 60 * 60 * 24));
          if (roznicaDni >= 0 && roznicaDni % interwal === 0) pasuje = true;
        }
      } else if (typ === 'dni_tygodnia') {
        const nazwyDni = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
        const nazwaDnia = nazwyDni[aktualnyDzien.getDay()];
        if (zadanie.dniTygodnia && zadanie.dniTygodnia.includes(nazwaDnia)) pasuje = true;
      }

      if (pasuje) {
        datyWystapien.push(formatujDateNaPL(aktualnyDzien));
      }
    }
    aktualnyDzien.setDate(aktualnyDzien.getDate() + 1);
  }

  return datyWystapien;
};

export default function Profil({ navigation, route }) {
  const currentUser = route?.params?.user || getSessionUser();
  const idUzytkownika = currentUser?.id_uzytkownika || route?.params?.id_uzytkownika || 1;
  const nazwaUzytkownika = currentUser?.login || currentUser?.nazwa || 'Ty';
  const kodRodziny = currentUser?.kod_rodziny || 'brak_kodu';

  const storage_prywatne = `@moje-zadania-${idUzytkownika}`;
  const storage_wspolne = `@wspolne-zadania-${kodRodziny}`;

  const [ifopen, setifopen] = useState(false);
  const [zadaniaPrywatne, setZadaniaPrywatne] = useState([]);
  const [zadaniaWspolne, setZadaniaWspolne] = useState([]);
  const [rozwinieteId, setRozwinieteId] = useState(null);

  const [text, setText] = useState('');
  const [dataZadania, setDataZadania] = useState('');
  const [czyWKalendarzu, setCzyWKalendarzu] = useState(false);
  const [openAdd, setOpenAdd] = useState(false);
  const [edytowaneId, setEdytowaneId] = useState(null);
  
  const [komunikatBleduDaty, setKomunikatBleduDaty] = useState('');
  const [poczatekTygodnia, setPoczatekTygodnia] = useState(pobierzPoczatekTygodnia(new Date()));

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  const szybkiZapisPrywatne = async (nowaLista) => {
    try {
      await AsyncStorage.setItem(storage_prywatne, JSON.stringify(nowaLista));
    } catch (e) {
      console.error('Błąd zapisu zadań prywatnych:', e);
    }
  };

  const szybkiZapisWspolne = async (nowaLista) => {
    try {
      await AsyncStorage.setItem(storage_wspolne, JSON.stringify(nowaLista));
    } catch (e) {
      console.error('Błąd zapisu zadań wspólnych:', e);
    }
  };

  const pobierzZadania = async () => {
    try {
      const [wczytanePrywatne, wczytaneWspolne] = await Promise.all([
        AsyncStorage.getItem(storage_prywatne),
        AsyncStorage.getItem(storage_wspolne)
      ]);

      if (wczytanePrywatne !== null) setZadaniaPrywatne(JSON.parse(wczytanePrywatne));
      else setZadaniaPrywatne([]);

      if (wczytaneWspolne !== null) setZadaniaWspolne(JSON.parse(wczytaneWspolne));
      else setZadaniaWspolne([]);
    } catch (e) {
      console.error('Błąd podczas pobierania zadań:', e);
    }
  };

  useEffect(() => {
    pobierzZadania();
  }, [idUzytkownika, kodRodziny]);

  const usunZadanie = (item) => {
    const bazoweId = item.oryginalneId || item.id;
    const czyPrywatne = zadaniaPrywatne.some(z => z.id === bazoweId);

    if (czyPrywatne) {
      setZadaniaPrywatne((poprzednie) => {
        const nowaLista = poprzednie.filter(zadanie => zadanie.id !== bazoweId);
        szybkiZapisPrywatne(nowaLista);
        return nowaLista;
      });
    }
    if (rozwinieteId === item.id) {
      setRozwinieteId(null);
    }
  };

  const przelaczWykonane = (item, nowyStan) => {
    const bazoweId = item.oryginalneId || item.id;
    const dataWystapienia = item.dataWyswietlana || item.data || 'Brak';
    const czyPrywatne = zadaniaPrywatne.some(z => z.id === bazoweId);

    if (czyPrywatne) {
      setZadaniaPrywatne((poprzednie) => {
        const nowaLista = poprzednie.map(zadanie => {
          if (zadanie.id === bazoweId) {
            const wykorDni = zadanie.wykonaneDni || {};
            return {
              ...zadanie,
              wykonaneDni: { ...wykorDni, [dataWystapienia]: nowyStan }
            };
          }
          return zadanie;
        });
        szybkiZapisPrywatne(nowaLista);
        return nowaLista;
      });
    } else {
      setZadaniaWspolne((poprzednie) => {
        const nowaLista = poprzednie.map(zadanie => {
          if (zadanie.id === bazoweId) {
            const wykorDni = zadanie.wykonaneDni || {};
            return {
              ...zadanie,
              wykonaneDni: { ...wykorDni, [dataWystapienia]: nowyStan }
            };
          }
          return zadanie;
        });
        szybkiZapisWspolne(nowaLista);
        return nowaLista;
      });
    }
  };

  const otworzDodawanie = () => {
    setEdytowaneId(null);
    setText('');
    setDataZadania('');
    setCzyWKalendarzu(false);
    setKomunikatBleduDaty('');
    setOpenAdd(true);
  };

  const otworzEdycje = (item) => {
    const bazoweId = item.oryginalneId || item.id;
    const czyPrywatne = zadaniaPrywatne.some(z => z.id === bazoweId);
    if (!czyPrywatne) return;

    setEdytowaneId(bazoweId);
    setText(item.text);
    setDataZadania(item.data && item.data !== 'Brak' ? item.data : '');
    setCzyWKalendarzu(item.czyWKalendarzu || false);
    setKomunikatBleduDaty('');
    setOpenAdd(true);
  };

  const dodajLubEdytujZadanie = (tresc) => {
    if (tresc.trim() === '') return;

    let finalnaData = 'Brak';
    let czyKalendarz = czyWKalendarzu;

    if (dataZadania.trim() !== '') {
      if (!walidujDate(dataZadania.trim())) {
        setKomunikatBleduDaty('Niepoprawny format lub zła data! Wpisz DD.MM.RRRR (np. 10.12.2026)');
        return;
      }
      finalnaData = dataZadania.trim();
      czyKalendarz = true;
    } else if (czyWKalendarzu) {
      const dzisiaj = new Date();
      finalnaData = formatujDateNaPL(dzisiaj);
    }

    setKomunikatBleduDaty('');

    if (edytowaneId !== null) {
      setZadaniaPrywatne((poprzednie) => {
        const nowaLista = poprzednie.map(zadanie => {
          if (zadanie.id === edytowaneId) {
            return {
              ...zadanie,
              text: tresc,
              data: finalnaData,
              czyWKalendarzu: czyKalendarz
            };
          }
          return zadanie;
        });
        szybkiZapisPrywatne(nowaLista);
        return nowaLista;
      });
    } else {
      setZadaniaPrywatne((poprzednie) => {
        const nowaLista = [
          {
            text: tresc, 
            id: Math.random().toString(),
            data: finalnaData,
            czyWKalendarzu: czyKalendarz,
            wykonaneDni: {},
            dodanyPrzez: nazwaUzytkownika,
          },
          ...poprzednie
        ];
        szybkiZapisPrywatne(nowaLista);
        return nowaLista;
      });
    }
    
    setText('');
    setDataZadania('');
    setCzyWKalendarzu(false);
    setEdytowaneId(null);
    setOpenAdd(false); 
  };

  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }

  const koniecTygodnia = new Date(poczatekTygodnia);
  koniecTygodnia.setDate(koniecTygodnia.getDate() + 6);
  koniecTygodnia.setHours(23, 59, 59, 999);
  const poczatekObj = new Date(poczatekTygodnia);
  poczatekObj.setHours(0, 0, 0, 0);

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

  const czyWWybranymTygodniu = (dataStr) => {
    if (!dataStr || dataStr === 'Brak') return false;
    const [dzien, miesiac, rok] = dataStr.split('.');
    if (!dzien || !miesiac || !rok) return false;

    const zadanieData = new Date(`${rok}-${miesiac}-${dzien}`);
    if (isNaN(zadanieData.getTime())) return false;

    return zadanieData >= poczatekObj && zadanieData <= koniecTygodnia;
  };

  const przypisaneWspolne = zadaniaWspolne.filter(item => {
    if (!item.uczestnicy || item.uczestnicy.length === 0) return true;
    return item.uczestnicy.some(u => {
      const czystaNazwaUczestnika = u.replace('@', '').trim().toLowerCase();
      return czystaNazwaUczestnika === nazwaUzytkownika.toLowerCase() || czystaNazwaUczestnika === 'wszyscy';
    });
  });

  const wszystkieZadaniaUzytkownika = [...zadaniaPrywatne, ...przypisaneWspolne];

  const zadaniaTygodniowe = [];
  const zadaniaBezDaty = [];

  wszystkieZadaniaUzytkownika.forEach(item => {
    const maDate = item.data && item.data !== 'Brak';
    const wTygodniu = maDate && czyWWybranymTygodniu(item.data);

    // 1. Sprawdzenie czy zadanie pasuje do widoku tygodniowego
    if (item.czyWKalendarzu && item.typPowtarzania && item.typPowtarzania !== 'jednorazowe') {
      const datyWystapien = pobierzDatyWystapienWTYgodniu(item, poczatekObj, koniecTygodnia);
      datyWystapien.forEach((dataWystapienia, index) => {
        const czyWykonaneDanyDzień = item.wykonaneDni ? !!item.wykonaneDni[dataWystapienia] : !!item.wykonane;
        zadaniaTygodniowe.push({
          ...item,
          id: `${item.id}_${dataWystapienia}_${index}`,
          oryginalneId: item.id,
          dataWyswietlana: dataWystapienia,
          aktualnieWykonane: czyWykonaneDanyDzień
        });
      });
    } else if (maDate && wTygodniu) {
      const czyWykonaneDanyDzień = item.wykonaneDni ? !!item.wykonaneDni[item.data] : !!item.wykonane;
      zadaniaTygodniowe.push({
        ...item,
        oryginalneId: item.id,
        dataWyswietlana: item.data,
        aktualnieWykonane: czyWykonaneDanyDzień
      });
    } 
    
    // 2. Do sekcji "bez daty" trafiają wyłącznie elementy całkowicie pozbawione daty
    if (!maDate) {
      const czyWykonaneDanyDzień = item.wykonaneDni ? !!item.wykonaneDni['Brak'] : !!item.wykonane;
      zadaniaBezDaty.push({
        ...item,
        oryginalneId: item.id,
        dataWyswietlana: 'Brak',
        aktualnieWykonane: czyWykonaneDanyDzień
      });
    }
  });

  const renderZadanieItem = ({ item }) => {
    const isRozwiniete = rozwinieteId === item.id;
    const bazoweId = item.oryginalneId || item.id;
    const czyPrywatne = zadaniaPrywatne.some(z => z.id === bazoweId);

    return (
      <View style={styles.zadanieItemContainer}>
        <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%', paddingHorizontal: 10 }}>
          <Checkbox
            style={styles.checkboxStyle}
            value={item.aktualnieWykonane}
            onValueChange={(val) => przelaczWykonane(item, val)}
            color={item.aktualnieWykonane ? '#4e1f08de' : undefined}
          />
          <TouchableOpacity onPress={() => setRozwinieteId(isRozwiniete ? null : item.id)} style={{flex: 1}}>
            <Text style={[styles.itemList, item.aktualnieWykonane && { textDecorationLine: 'line-through', color: '#777' }]}>
              {item.text}
            </Text>
          </TouchableOpacity>
        </View>

        {isRozwiniete && (
          <View style={styles.szczegoly}>                    
            <Text style={{ fontSize: 16, fontFamily: 'common font' }}>Status: {item.aktualnieWykonane ? 'wykonane': 'do zrobienia'}</Text>
            <Text style={{ fontSize: 16, fontFamily: 'common font' }}>Data: {item.dataWyswietlana || item.data || 'Brak'}</Text>
            <Text style={{ fontSize: 16, fontFamily: 'common font' }}>
              W kalendarzu: {item.czyWKalendarzu ? 'Tak' : 'Nie'}
            </Text>
            
            {czyPrywatne && (
              <View style={styles.szczegolyPrzyciskiRow}>
                <TouchableOpacity onPress={() => otworzEdycje(item)}>
                  <Text style={[styles.przyciskTekst, { color: '#1f3db8b4' }]}>Edytuj</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => usunZadanie(item)}>
                  <Text style={[styles.przyciskTekst, { color: '#b13333b4' }]}>Usuń</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  return ( 
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.menuButton} onPress={() => setifopen(true)}>
          <Text style={styles.normalTextMenu}>=</Text>
        </TouchableOpacity>
        <Text style={styles.whiteHeaderText}>Co Kto?</Text>
        <View style={{ width: 50, margin: 5 }} />
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={{alignItems: 'center', width: '100%'}}>
          <Text style={styles.blackHeaderText}>Mój kalendarz</Text>
        </View>

        <View style={{width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 10, marginBottom: 10}}>
          <Text style={styles.subtittle}>Moja lista zadań</Text>
          <TouchableOpacity onPress={otworzDodawanie} style={styles.plusButton}>
            <Text style={styles.plusButtonText}>Dodaj nowe zadanie</Text>
          </TouchableOpacity>
        </View>  

        <View style={styles.tydzienPasek}>
          <TouchableOpacity onPress={poprzedniTydzien} style={{ paddingHorizontal: 15 }}>
            <Text style={styles.strzalkaText}>◀</Text>
          </TouchableOpacity>
          <Text style={styles.zakresText}>{zakresEtykieta}</Text>
          <TouchableOpacity onPress={nastepnyTydzien} style={{ paddingHorizontal: 15 }}>
            <Text style={styles.strzalkaText}>▶</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sekcjaContainer}>
          <Text style={styles.sekcjaTytul}>Zadania w tym tygodniu</Text>
          {zadaniaTygodniowe.length === 0 ? (
            <Text style={styles.brakZadanText}>Brak zadań w tym tygodniu</Text>
          ) : (
            <FlatList
              data={zadaniaTygodniowe}
              keyExtractor={(item) => item.id}
              scrollEnabled={false}
              style={{ width: '100%' }}
              contentContainerStyle={{ alignItems: 'center' }}
              renderItem={renderZadanieItem}
            />
          )}
        </View>

        <View style={styles.sekcjaContainer}>
          <Text style={styles.sekcjaTytul}>Zadania bez daty</Text>
          {zadaniaBezDaty.length === 0 ? (
            <Text style={styles.brakZadanText}>Brak zadań bez daty</Text>
          ) : (
            <FlatList
              data={zadaniaBezDaty}
              keyExtractor={(item) => item.id}
              scrollEnabled={false}
              style={{ width: '100%' }}
              contentContainerStyle={{ alignItems: 'center' }}
              renderItem={renderZadanieItem}
            />
          )}
        </View>

        <Modal
          transparent={true}
          visible={openAdd}
          onRequestClose={() => setOpenAdd(false)}
        >
          <View style={styles.modalOverlay}>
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
              
              <View style={{marginTop:5, marginBottom:10, alignItems: 'center', width: '100%'}}>
                <Text style={styles.normalText}>Dodaj do kalendarza:</Text> 
                <Switch
                  value={czyWKalendarzu}
                  onValueChange={(val) => setCzyWKalendarzu(val)}
                  thumbColor={czyWKalendarzu ? '#b7f0d8d0' : '#d66d6dc4'}
                />
              </View>

              {czyWKalendarzu && (
                <>
                  <TextInput
                    style={styles.inputText}
                    placeholder='data wykonania (DD.MM.RRRR)'
                    onChangeText={(val) => {
                      setDataZadania(val);
                      if (komunikatBleduDaty) setKomunikatBleduDaty('');
                    }}
                    value={dataZadania}
                  />
                  {komunikatBleduDaty ? (
                    <Text style={styles.errorText}>{komunikatBleduDaty}</Text>
                  ) : null}
                </>
              )}

              <View style={styles.modalButtonsRow}>
                <Button onPress={() => setOpenAdd(false)} title='Anuluj' color='#6b3727' />
                <Button 
                  onPress={() => dodajLubEdytujZadanie(text)} 
                  title={edytowaneId !== null ? 'Zapisz' : 'Dodaj'} 
                  color='#3a0e00bb' 
                />
              </View>
            </View>
          </View>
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
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 5,
    margin: 5,
  },
  plusButtonText: {
    fontSize: 16,
    color: 'white',
    fontFamily: 'common font',
    fontWeight: 'bold',
  },
  inputText: {
    borderWidth: 2,
    borderColor: '#313131',
    fontSize: 20,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
    padding: 5,
    margin: 5,
    width: '100%',
    backgroundColor: '#fff',
  },
  errorText: {
    color: '#b13333',
    fontSize: 14,
    fontFamily: 'common font',
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 4,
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
  itemList: {
    fontSize: 20,
    fontFamily: 'common font',
    margin: 5,
    padding: 5,
  },
  checkboxStyle: {
    width: 24,
    height: 24,
    marginLeft: 5,
  },
  zadanieItemContainer: {
    marginVertical: 4, 
    alignItems: 'center', 
    width: '100%', 
    paddingBottom: 8, 
    borderBottomWidth: 1, 
    borderBottomColor: '#d3bca8',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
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
    fontSize: 26,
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
    borderWidth: 2,
    borderColor: 'black',
    padding: 8,
    marginTop: 4,
    width: '94%',
    alignSelf: 'center',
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
  subtittle: {
    fontSize: 25,
    fontWeight: '600',
    fontFamily: 'common font',
    color: 'black',
    marginBottom: 5,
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
  sekcjaContainer: {
    width: '100%',
    padding: 5,
    marginBottom: 10,
  },
  sekcjaTytul: {
    fontSize: 20,
    fontWeight: 'bold',
    fontFamily: 'common font',
    color: '#4e1f0888',
    marginBottom: 8,
    textAlign: 'left',
  },
  brakZadanText: {
    fontSize: 16,
    fontFamily: 'common font',
    color: '#666',
    padding: 10,
    textAlign: 'center',
  },
});