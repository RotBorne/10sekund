import { StatusBar } from 'expo-status-bar';
import { StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  TextInput,
  Platform, 
  FlatList,
  Button,
  Switch,
  Modal} from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Checkbox from 'expo-checkbox';

import Sidebar from "../scene/sidebar";
import { getSessionUser } from './session';

const API_URL = Platform.OS === 'web' 
  ? 'http://localhost:5000' 
  : 'http://10.0.2.2:5000';

export default function Profil({ navigation , route}) {
  const currentUser = route?.params?.user || getSessionUser();
  const idUzytkownika = currentUser?.id_uzytkownika || route?.params?.id_uzytkownika || 1;
  const storage_zadania = `@moje-zadania-${idUzytkownika}`;

  const [ifopen, setifopen] = useState(false);
  const [zadania, setZadania] = useState([]);
  
  // Stan przechowujący ID zadania, którego szczegóły są aktualnie rozwinięte
  const [rozwinieteId, setRozwinieteId] = useState(null);

  const usunZadanie = (id) => {
    setZadania((poprzednieZadanie) => {
      const nowaLista = poprzednieZadanie.filter(zadanie => zadanie.id !== id);
      szybkiZapis(nowaLista);
      return nowaLista;
    });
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

  const [text, setText] = useState('');
  const [dataZadania, setDataZadania] = useState('');
  const [czyWKalendarzu, setCzyWKalendarzu] = useState(false);

  const dodajZadanie = (text) => {
    if (text.trim() === '') return;
    
    // Jeśli switch jest włączony i podano datę, używamy jej. W przeciwnym razie ustawiamy 'Brak'.
    let finalnaData = 'Brak';
    if (czyWKalendarzu && dataZadania.trim() !== '') {
      finalnaData = dataZadania.trim();
    }

    setZadania((poprzednie) => {
      const nowaLista = [
        {
          text: text, 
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
    setText('');
    setDataZadania('');
    setCzyWKalendarzu(false);
    setOpenAdd(false); 
  };

  useEffect(() => {
    const wczytajZadania = async () => {
      try {
        const zapisaneZadania = await AsyncStorage.getItem(storage_zadania);
        if (zapisaneZadania !== null) {
          setZadania(JSON.parse(zapisaneZadania));
        } else {
          const domyslne = [
            { text: 'dodaj nowe zadanie', id: '1', data: 'Brak', czyWKalendarzu: false, wykonane: false },
            { text: 'dodaj drugie zadanie', id: '2', data: 'Brak', czyWKalendarzu: false, wykonane: false }
          ];
          setZadania(domyslne);
          await AsyncStorage.setItem(storage_zadania, JSON.stringify(domyslne));
        }
      } catch (error) {
        console.error('Błąd podczas wczytywania zadań', error);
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

  const [openAdd, setOpenAdd] = useState(false);

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }

  // Sortowanie chronologiczne: zadania bez daty ('Brak') lądują na samej górze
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
          <Text style={styles.normalText}>=</Text>
        </TouchableOpacity>
        <Text style={styles.whiteHeaderText}>Co Kto?</Text>
        <View style={{ width: 50, margin: 5 }} />
      </View>

      <View style={styles.body}>
        <View style={{alignItems: 'center', width: '100%'}}>
          <Text style={styles.blackHeaderText}>Mój kalendarz</Text>
        </View>

        <View style={{width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 10}}>
          <Text style={styles.subtittle}>Moje zadania</Text>
          <TouchableOpacity onPress={() => setOpenAdd(true)} style={styles.plusButton}>
            <Text style={styles.plusButtonText}>Dodaj nowe zadanie</Text>
          </TouchableOpacity>
        </View>  

        <FlatList
          data={posortowaneZadania}
          keyExtractor={(item) => item.id}
          style={{ width: '100%' }}
          contentContainerStyle={{ alignItems: 'center' }}
          renderItem={({ item }) => {
            const isRozwiniete = rozwinieteId === item.id;
            return (
              <View style={styles.zadanieItemContainer}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Checkbox
                    style={styles.checkboxStyle}
                    value={item.wykonane}
                    onValueChange={(val) => przelaczWykonane(item.id, val)}
                    color={item.wykonane ? '#4e1f08de' : 'black'}
                  />
                  <TouchableOpacity onPress={() => setRozwinieteId(isRozwiniete ? null : item.id)}>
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
                    <TouchableOpacity onPress={() => usunZadanie(item.id)} style={{ marginTop: 5 }}>
                      <Text style={{ fontSize: 16, fontFamily: 'common font', color: '#b13333b4', fontWeight: 'bold' }}>Usuń zadanie</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />

        {/* WYSKAKUJĄCE OKIENKO (MODAL) DO DODAWANIA ZADANIA */}
        <Modal
          transparent={true}
          visible={openAdd}
          onRequestClose={() => setOpenAdd(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Nowe zadanie</Text>
              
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
                  trackColor={'#ffff'}
                  thumbColor={czyWKalendarzu ? '#b7f0d8d0' : '#d66d6dc4'}
                />
              </View>

              {/* Pole daty pojawia się warunkowo tylko wtedy, gdy switch jest włączony */}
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
                <Button onPress={() => dodajZadanie(text)} title='Dodaj' color='#3a0e00bb' />
              </View>
            </View>
          </View>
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
    marginLeft: 30,
    padding: 5,
    marginTop: 4,
  },
  subtittle: {
    fontSize: 25,
    fontWeight: '600',
    fontFamily: 'common font',
    color: 'black',
    marginBottom: 15,
  },
});