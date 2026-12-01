import { StatusBar } from 'expo-status-bar';
import { StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  TextInput,
  Platform, 
  FlatList,
  Button,
  Modal,
  ScrollView } from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Checkbox from 'expo-checkbox';

import Sidebar from "../scene/sidebar";
import { getSessionUser } from './session';

const API_URL = Platform.OS === 'web' 
  ? 'http://localhost:5000' 
  : 'http://10.0.2.2:5000';

export default function ZadaniaWspolne({ navigation, route }) {
  const currentUser = route?.params?.user || getSessionUser();
  const kodRodziny = currentUser?.kod_rodziny || 'brak_kodu';
  const storage_zadania = `@wspolne-zadania-${kodRodziny}`;

  const [ifopen, setifopen] = useState(false);
  const [openAdd, setOpenAdd] = useState(false);
  const [zadania, setZadania] = useState([]);
  
  // Stan rozwijania szczegółów zadania
  const [rozwinieteId, setRozwinieteId] = useState(null);

  // Stan do obsługi edycji zadania
  const [edytowaneId, setEdytowaneId] = useState(null);

  // Pola formularza dodawania/edycji zadania wspólnego
  const [text, setText] = useState('');
  const [dataZadania, setDataZadania] = useState(''); // data początkowa (DD.MM.RRRR)
  const [typPowtarzania, setTypPowtarzania] = useState('jednorazowe'); // 'jednorazowe', 'codziennie', 'co_ile_dni', 'dni_tygodnia'
  const [interwalDni, setInterwalDni] = useState(''); // np. co 2 dni
  const [wybraneDniTygodnia, setWybraneDniTygodnia] = useState({
    Poniedziałek: false,
    Wtorek: false,
    Środa: false,
    Czwartek: false,
    Piątek: false,
    Sobota: false,
    Niedziela: false,
  });

  const dniTygodniaLista = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];

  const przelaczDzieńTygodnia = (dzien) => {
    setWybraneDniTygodnia(prev => ({
      ...prev,
      [dzien]: !prev[dzien]
    }));
  };

  const usunZadanie = (id) => {
    setZadania((poprzednie) => {
      const nowaLista = poprzednie.filter(zadanie => zadanie.id !== id);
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

  // Otwieranie modala w trybie dodawania
  const otworzDodawanie = () => {
    setEdytowaneId(null);
    setText('');
    setDataZadania('');
    setTypPowtarzania('jednorazowe');
    setInterwalDni('');
    setWybraneDniTygodnia({
      Poniedziałek: false, Wtorek: false, Środa: false, Czwartek: false, Piątek: false, Sobota: false, Niedziela: false
    });
    setOpenAdd(true);
  };

  // Otwieranie modala w trybie edycji
  const otworzEdycje = (item) => {
    setEdytowaneId(item.id);
    setText(item.text);
    setDataZadania(item.data && item.data !== 'Brak' ? item.data : '');
    setTypPowtarzania(item.typPowtarzania || 'jednorazowe');
    setInterwalDni(item.interwalDni || '');
    
    const noweDni = {
      Poniedziałek: false, Wtorek: false, Środa: false, Czwartek: false, Piątek: false, Sobota: false, Niedziela: false
    };
    if (item.dniTygodnia && Array.isArray(item.dniTygodnia)) {
      item.dniTygodnia.forEach(dzien => {
        if (noweDni.hasOwnProperty(dzien)) {
          noweDni[dzien] = true;
        }
      });
    }
    setWybraneDniTygodnia(noweDni);
    setOpenAdd(true);
  };

  const dodajLubEdytujZadanie = () => {
    if (text.trim() === '') return;

    let finalnaData = dataZadania.trim();
    if (finalnaData === '') {
      const dzisiejsza = new Date();
      const dzien = String(dzisiejsza.getDate()).padStart(2, '0');
      const miesiac = String(dzisiejsza.getMonth() + 1).padStart(2, '0');
      const rok = dzisiejsza.getFullYear();
      finalnaData = `${dzien}.${miesiac}.${rok}`;
    }

    const aktywneDni = Object.keys(wybraneDniTygodnia).filter(dzien => wybraneDniTygodnia[dzien]);

    if (edytowaneId !== null) {
      // Edycja istniejącego zadania
      setZadania((poprzednie) => {
        const nowaLista = poprzednie.map(zadanie => {
          if (zadanie.id === edytowaneId) {
            return {
              ...zadanie,
              text: text.trim(),
              data: finalnaData,
              typPowtarzania: typPowtarzania,
              interwalDni: interwalDni.trim(),
              dniTygodnia: aktywneDni,
            };
          }
          return zadanie;
        });
        szybkiZapis(nowaLista);
        return nowaLista;
      });
    } else {
      // Dodawanie nowego zadania
      const noweZadanie = {
        text: text.trim(),
        id: Math.random().toString(),
        data: finalnaData,
        czyWKalendarzu: true,
        wykonane: false,
        typPowtarzania: typPowtarzania,
        interwalDni: interwalDni.trim(),
        dniTygodnia: aktywneDni,
      };

      setZadania((poprzednie) => {
        const nowaLista = [noweZadanie, ...poprzednie];
        szybkiZapis(nowaLista);
        return nowaLista;
      });
    }

    // Reset formularza i zamknięcie modalu
    setText('');
    setDataZadania('');
    setTypPowtarzania('jednorazowe');
    setInterwalDni('');
    setWybraneDniTygodnia({
      Poniedziałek: false, Wtorek: false, Środa: false, Czwartek: false, Piątek: false, Sobota: false, Niedziela: false
    });
    setEdytowaneId(null);
    setOpenAdd(false);
  };

  useEffect(() => {
    const wczytajZadania = async () => {
      try {
        const zapisaneZadania = await AsyncStorage.getItem(storage_zadania);
        if (zapisaneZadania !== null) {
          setZadania(JSON.parse(zapisaneZadania));
        } else {
          const domyslne = [];
          setZadania(domyslne);
          await AsyncStorage.setItem(storage_zadania, JSON.stringify(domyslne));
        }
      } catch (error) {
        console.error('Błąd podczas wczytywania zadań wspólnych', error);
      }
    };
    wczytajZadania();
  }, [storage_zadania]);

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

  // Sortowanie chronologiczne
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
        <Text style={styles.whiteHeaderText}>Co Kto?</Text>
        <View style={{ width: 50, margin: 5 }} />
      </View>

      <View style={styles.body}>
        <View style={{alignItems: 'center', width: '100%'}}>
          <Text style={styles.blackHeaderText}>Zadania Wspólne</Text>
        </View>

        <View style={{width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 10}}>
          <Text style={styles.subtittle}>Lista zadań rodziny</Text>
          <TouchableOpacity onPress={otworzDodawanie} style={styles.plusButton}>
            <Text style={styles.plusButtonText}>Dodaj zadanie</Text>
          </TouchableOpacity>
        </View>  

        <FlatList
          data={posortowaneZadania}
          keyExtractor={(item) => item.id}
          style={{ width: '100%' }}
          contentContainerStyle={{ alignItems: 'center' }}
          renderItem={({ item }) => {
            const isRozwiniete = rozwinieteId === item.id;
            
            let tekstTypu = 'Jednorazowe';
            if (item.typPowtarzania === 'codziennie') tekstTypu = 'Codziennie';
            else if (item.typPowtarzania === 'co_ile_dni') tekstTypu = 'Co określoną liczbę dni';
            else if (item.typPowtarzania === 'dni_tygodnia') tekstTypu = 'Konkretne dni tygodnia';

            let tekstSzczegolow = '';
            if (item.typPowtarzania === 'co_ile_dni' && item.interwalDni) {
              tekstSzczegolow = `Co ile dni: ${item.interwalDni}`;
            } else if (item.typPowtarzania === 'dni_tygodnia' && item.dniTygodnia && item.dniTygodnia.length > 0) {
              tekstSzczegolow = `Dni tygodnia: ${item.dniTygodnia.join(', ')}`;
            }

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
                    <Text style={{ fontSize: 16, fontFamily: 'common font' }}>Data startu: {item.data || 'Brak'}</Text>
                    <Text style={{ fontSize: 16, fontFamily: 'common font' }}>Typ wyświetlania: {tekstTypu}</Text>
                    {tekstSzczegolow !== '' && (
                      <Text style={{ fontSize: 16, fontFamily: 'common font' }}>{tekstSzczegolow}</Text>
                    )}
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
          }}
        />

        {/* MODAL DO DODAWANIA I EDYCJI ZADANIA WSPÓLNEGO */}
        <Modal
          transparent={true}
          visible={openAdd}
          onRequestClose={() => setOpenAdd(false)}
        >
          <ScrollView contentContainerStyle={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>
                {edytowaneId !== null ? 'Edytuj zadanie wspólne' : 'Nowe zadanie wspólne'}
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

              <Text style={[styles.normalText, {fontSize: 18, marginTop: 10}]}>Powtarzanie:</Text>
              <View style={{flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginVertical: 5}}>
                <TouchableOpacity 
                  style={[styles.chipButton, typPowtarzania === 'jednorazowe' && styles.chipActive]} 
                  onPress={() => setTypPowtarzania('jednorazowe')}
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
                <View style={{width: '100%', marginVertical: 5, paddingHorizontal: 5}}>
                  <Text style={[styles.normalText, {fontSize: 14, textAlign: 'center', marginBottom: 5}]}>Wybierz dni tygodnia:</Text>
                  {dniTygodniaLista.map((dzien) => (
                    <View key={dzien} style={{flexDirection: 'row', alignItems: 'center', marginVertical: 3, justifyContent: 'space-between', paddingHorizontal: 20}}>
                      <Text style={{fontSize: 16, fontFamily: 'common font'}}>{dzien}</Text>
                      <Checkbox
                        style={styles.checkboxStyle}
                        value={wybraneDniTygodnia[dzien]}
                        onValueChange={() => przelaczDzieńTygodnia(dzien)}
                        color={wybraneDniTygodnia[dzien] ? '#4e1f08de' : 'black'}
                      />
                    </View>
                  ))}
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

      </View>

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
    flex: 1,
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
    marginBottom: 10,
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
    marginBottom: 15,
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
  }
});