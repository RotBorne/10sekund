//import bibliotek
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

//import komponentów
import Sidebar from "../components/sidebar";
import { getSessionUser } from '../components/session';
import {styles} from '../components/normalStyle.js';

const API_URL = Platform.OS === 'web' 
  ? 'http://localhost:5000' 
  : 'http://10.0.2.2:5000';

function sprawdzFormatDaty(data) {
  if (typeof data !== 'string') return false;

  const tekst = data.trim();
  if (tekst === '') return false;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(tekst)) return false;

  const [rokStr, miesiacStr, dzienStr] = tekst.split('-');
  const rok = Number(rokStr);
  const miesiac = Number(miesiacStr);
  const dzien = Number(dzienStr);

  if (miesiac < 1 || miesiac > 12) return false;
  if (dzien < 1 || dzien > 31) return false;

  // Sprawdza czy taka data naprawdę istnieje (np. odrzuca 30 lutego)
  const sprawdzanaData = new Date(rok, miesiac - 1, dzien);
  return (
    sprawdzanaData.getFullYear() === rok &&
    sprawdzanaData.getMonth() === miesiac - 1 &&
    sprawdzanaData.getDate() === dzien
  );
}

export default function Profil({ navigation , route}) {
  const currentUser = route?.params?.user || getSessionUser();
  const idUzytkownika = currentUser?.id_uzytkownika || route?.params?.id_uzytkownika || 1;
  
  //async storage
  const storage_zadania = `@moje-zadania-${idUzytkownika}`;
  const [zadania, setZadania] = useState([]);
  
  //otwieranie paska bocznego
  const [ifopen, setifopen] = useState(false);
  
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

    let finalnaData = 'Brak';
    if (czyWKalendarzu) {
      if (!sprawdzFormatDaty(dataZadania)) {
        if (Platform.OS === 'web') {
          window.alert('Błąd: Wpisz poprawną datę w formacie RRRR-MM-DD.');
        } else {
          Alert.alert('Błąd', 'Wpisz poprawną datę w formacie RRRR-MM-DD.');
        }
        return;
      }
      finalnaData = dataZadania.trim();
    }

    setZadania((poprzednie) => {
      const nowaLista = [
        {
          text: text,
          id: Math.random().toString(),
          data: finalnaData,
          czyWKalendarzu: czyWKalendarzu,
          wykonane: false,
        },
        ...poprzednie,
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
          const domyslne = [];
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
    if (!dataA || dataA === 'Brak') return -1;
    if (!dataB || dataB === 'Brak') return 1;

    return String(dataA).localeCompare(String(dataB));
  });
  const trescZad=(text)=>{
    {text===''&&
      <Text style={styles.error}>
        Dodaj treść zadania
      </Text>
    }
  }
  return ( 
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.sidebarButton} onPress={() => setifopen(true)}>
          <Text style={styles.sidebarText}>...</Text>
        </TouchableOpacity>
        <Text style={styles.whiteHeaderText}>Co Kto?</Text>
      </View>

      <View style={styles.body}>
          <Text style={styles.blackHeaderText}>Moje zadania</Text>

          <TouchableOpacity onPress={() => setOpenAdd(true)} style={styles.button}>
            <Text style={[{fontSize: 15},styles.buttonText]}>Dodaj nowe zadanie</Text>
          </TouchableOpacity> 

        <FlatList
          data={posortowaneZadania}
          keyExtractor={(item) => item.id}
          style={localStyles.flatList}
          renderItem={({ item }) => {
            const isRozwiniete = rozwinieteId === item.id;
            return (
              <View>
                <View style={{ flexDirection: 'row' }}>
                  <Checkbox
                    style={[{marginVertical:5, marginHorizontal: 10}, styles.checkBox]}
                    value={item.wykonane}
                    onValueChange={(val) => przelaczWykonane(item.id, val)}
                    color={item.wykonane ? '#4e1f08de' : 'black'}
                  />
                  <TouchableOpacity onPress={() => setRozwinieteId(isRozwiniete ? null : item.id)}>
                    <Text style={localStyles.text}>
                      {item.text}
                    </Text>
                  </TouchableOpacity>
                </View>

                {isRozwiniete && (
                  <View style={styles.panel}>                    
                    <Text style={{ fontSize: 16, fontFamily: 'common font' }}>Status: {item.wykonane ? 'wykonane': 'do zrobienia'}</Text>
                    <Text style={{ fontSize: 16, fontFamily: 'common font' }}>Data: {item.data || 'Brak'}</Text>
                    <Text style={{ fontSize: 16, fontFamily: 'common font' }}>
                      W kalendarzu: {item.czyWKalendarzu ? 'Tak' : 'Nie'}
                    </Text>
                    <TouchableOpacity onPress={() => usunZadanie(item.id)} style={{ padding: 2 }}>
                      <Text style={{ fontSize: 16, fontFamily: 'common font', color: '#b13333b4', fontWeight: 'bold' }}>Usuń zadanie</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />

        {/* okienko dodawania zadania*/}
        <Modal
          transparent={true}
          visible={openAdd}
          animationType='none'
          onRequestClose={() => setOpenAdd(false)}
        >
          <View style={localStyles.modalTlo}>
            <View style={localStyles.modalContent}>
              <Text style={[{fontSize: 20},styles.blackHeaderText]}>Nowe zadanie</Text>
              
              <TextInput
                style={[{fontSize: 10,padding:5},styles.inputText]}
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
  <View style={{ width: '100%' }}>
    <TextInput
      style={[{ fontSize: 10, padding: 5 }, styles.inputText]}
      placeholder="data wykonania (RRRR-MM-DD)"
      onChangeText={(val) => setDataZadania(val)}
      value={dataZadania}
    />
  </View>
)}
              <View style={localStyles.modalRow}>
                <TouchableOpacity onPress={() => setOpenAdd(false)} style={styles.button}>
                  <Text style={[{fontSize: 15},styles.buttonText]}>Anuluj</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => 
                {dodajZadanie(text);
                  trescZad(text);}} 
                  style={styles.button}>
                  <Text style={[{fontSize: 15},styles.buttonText]}>Dodaj</Text>
                </TouchableOpacity>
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

const localStyles = StyleSheet.create({
  flatList:{
    alignSelf: 'flex-start',
    flexDirection: 'row',
    width: '90%',
  },
  text:{
    fontSize:25,
    fontFamily:'common font',
  },
//style okienka
  modalTlo:{
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent:{
    width:'90%',
    backgroundColor: '#f1c6a7',
    borderWidth:2,
    borderColor: '#af9079',
    borderRadius:10,
    padding:20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
  },
  modalRow:{
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginTop: 15,
  },
});