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
  ScrollView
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

export default function Profil({ navigation, route }) {
  const currentUser = route?.params?.user || getSessionUser();
  const idUzytkownika = currentUser?.id_uzytkownika || route?.params?.id_uzytkownika || 1;
  const storage_zadania = `@moje-zadania-${idUzytkownika}`;

  const [ifopen, setifopen] = useState(false);
  const [zadania, setZadania] = useState([]);
  const [rozwinieteId, setRozwinieteId] = useState(null);

  const [text, setText] = useState('');
  const [dataZadania, setDataZadania] = useState('');
  const [czyWKalendarzu, setCzyWKalendarzu] = useState(false);
  const [openAdd, setOpenAdd] = useState(false);
  const [edytowaneId, setEdytowaneId] = useState(null);

  // Stan wybranego tygodnia (wzorowany na Kalendarz.js)
  const [poczatekTygodnia, setPoczatekTygodnia] = useState(pobierzPoczatekTygodnia(new Date()));

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  const szybkiZapis = async (nowaLista) => {
    try {
      await AsyncStorage.setItem(storage_zadania, JSON.stringify(nowaLista));
    } catch (e) {
      console.error('Błąd podczas zapisywania zadań:', e);
    }
  };

  const pobierzZadania = async () => {
    try {
      const wczytaneZadania = await AsyncStorage.getItem(storage_zadania);
      if (wczytaneZadania !== null) {
        setZadania(JSON.parse(wczytaneZadania));
      } else {
        setZadania([]);
      }
    } catch (e) {
      console.error('Błąd podczas pobierania zadań:', e);
    }
  };

  useEffect(() => {
    pobierzZadania();
  }, [idUzytkownika]);

  const usunZadanie = (id) => {
    setZadania((poprzednieZadanie) => {
      const nowaLista = poprzednieZadanie.filter(zadanie => zadanie.id !== id);
      szybkiZapis(nowaLista);
      return nowaLista;
    });
    if (rozwinieteId === id) {
      setRozwinieteId(null);
    }
  };

  const przelaczWykonane = (id, nowyStan) => {
    setZadania((poprzednie) => {
      const nowaLista = poprzednie.map(zadanie => {
        if (zadanie.id === id) {
          return { ...zadanie, wykonane: nowyStan };
        }
        return zadanie;
      });
      szybkiZapis(nowaLista);
      return nowaLista;
    });
  };

  const otworzDodawanie = () => {
    setEdytowaneId(null);
    setText('');
    setDataZadania('');
    setCzyWKalendarzu(false);
    setOpenAdd(true);
  };

  const otworzEdycje = (item) => {
    setEdytowaneId(item.id);
    setText(item.text);
    setDataZadania(item.data && item.data !== 'Brak' ? item.data : '');
    setCzyWKalendarzu(item.czyWKalendarzu || false);
    setOpenAdd(true);
  };

  const dodajLubEdytujZadanie = (tresc) => {
    if (tresc.trim() === '') return;
    
    let finalnaData = 'Brak';
    if (czyWKalendarzu) {
      if (dataZadania.trim() !== '') {
        finalnaData = dataZadania.trim();
      } else {
        const dzisiaj = new Date();
        finalnaData = formatujDateNaPL(dzisiaj);
      }
    }

    if (edytowaneId !== null) {
      setZadania((poprzednie) => {
        const nowaLista = poprzednie.map(zadanie => {
          if (zadanie.id === edytowaneId) {
            return {
              ...zadanie,
              text: tresc,
              data: finalnaData,
              czyWKalendarzu: czyWKalendarzu
            };
          }
          return zadanie;
        });
        szybkiZapis(nowaLista);
        return nowaLista;
      });
    } else {
      setZadania((poprzednie) => {
        const nowaLista = [
          {
            text: tresc, 
            id: Math.random().toString(),
            data: finalnaData,
            czyWKalendarzu: czyWKalendarzu,
            wykonane: false
          },
          ...poprzednie
        ];
        szybkiZapis(nowaLista);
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

  // Obliczanie końca tygodnia i zakresu etykiety tak jak w kalendarz.js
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

  const czyWWybranymTygodniu = (dataStr) => {
    if (!dataStr || dataStr === 'Brak') return false;
    const [dzien, miesiac, rok] = dataStr.split('.');
    if (!dzien || !miesiac || !rok) return false;

    const zadanieData = new Date(`${rok}-${miesiac}-${dzien}`);
    if (isNaN(zadanieData.getTime())) return false;

    const poczatek = new Date(poczatekTygodnia);
    poczatek.setHours(0, 0, 0, 0);
    const koniec = new Date(koniecTygodnia);
    koniec.setHours(23, 59, 59, 999);

    return zadanieData >= poczatek && zadanieData <= koniec;
  };

  const zadaniaBezDaty = zadania.filter(item => !item.data || item.data === 'Brak' || !item.czyWKalendarzu);
  const zadaniaTygodniowe = zadania.filter(item => item.czyWKalendarzu && czyWWybranymTygodniu(item.data));

  const renderZadanieItem = ({ item }) => {
    const isRozwiniete = rozwinieteId === item.id;
    return (
      <View style={styles.zadanieItemContainer}>
        <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%', paddingHorizontal: 10 }}>
          <Checkbox
            style={styles.checkboxStyle}
            value={item.wykonane}
            onValueChange={(val) => przelaczWykonane(item.id, val)}
            color={item.wykonane ? '#4e1f08de' : undefined}
          />
          <TouchableOpacity onPress={() => setRozwinieteId(isRozwiniete ? null : item.id)} style={{flex: 1}}>
            <Text style={[styles.itemList, item.wykonane && { textDecorationLine: 'line-through', color: '#777' }]}>
              {item.text}
            </Text>
          </TouchableOpacity>
        </View>

        {isRozwiniete && (
          <View style={styles.szczegoly}>                    
            <Text style={{ fontSize: 16, fontFamily: 'common font' }}>Status: {item.wykonane ? 'wykonane': 'do zrobienia'}</Text>
            <Text style={{ fontSize: 16, fontFamily: 'common font' }}>Data: {item.data || 'Brak'}</Text>
            <Text style={{ fontSize: 16, fontFamily: 'common font' }}>
              W kalendarzu: {item.czyWKalendarzu ? 'Tak' : 'Nie'}
            </Text>
            <View style={styles.szczegolyPrzyciskiRow}>
              <TouchableOpacity onPress={() => otworzEdycje(item)}>
                <Text style={[styles.przyciskTekst, { color: '#1f3db8b4' }]}>Edytuj</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => usunZadanie(item.id)}>
                <Text style={[styles.przyciskTekst, { color: '#b13333b4' }]}>Usuń</Text>
              </TouchableOpacity>
            </View>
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

        {/* PASEK PRZEŁĄCZANIA TYGODNIA (identyczny jak w kalendarz.js) */}
        <View style={styles.tydzienPasek}>
          <TouchableOpacity onPress={poprzedniTydzien} style={{ paddingHorizontal: 15 }}>
            <Text style={styles.strzalkaText}>◀</Text>
          </TouchableOpacity>
          <Text style={styles.zakresText}>{zakresEtykieta}</Text>
          <TouchableOpacity onPress={nastepnyTydzien} style={{ paddingHorizontal: 15 }}>
            <Text style={styles.strzalkaText}>▶</Text>
          </TouchableOpacity>
        </View>

        {/* SEKCJA 1: ZADANIA W TYM TYGODNIU */}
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

        {/* SEKCJA 2: ZADANIA BEZ DATY */}
        <View style={styles.sekcjaContainer}>
          <Text style={styles.sekcjaTytul}>Zadania bez daty / inne</Text>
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

        {/* MODAL DO DODAWANIA I EDYCJI */}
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
                <TextInput
                  style={styles.inputText}
                  placeholder='data wykonania (DD.MM.RRRR)'
                  onChangeText={(val) => setDataZadania(val)}
                  value={dataZadania}
                />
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