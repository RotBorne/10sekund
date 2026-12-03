import { StatusBar } from 'expo-status-bar';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
} from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useContext } from 'react';
import DropDownPicker from 'react-native-dropdown-picker';
import Checkbox from 'expo-checkbox';

import { ValueContext } from '../context/typ';
import Sidebar from '../scene/sidebar';
import { getSessionUser, setSessionUser } from './session';

const API_URL_DOLACZ = Platform.OS === 'web' 
  ? 'http://localhost:5000/api/dolacz-rodzina' 
  : 'http://10.0.2.2:5000/api/dolacz-rodzina';

const API_URL_NOWA = Platform.OS === 'web' 
  ? 'http://localhost:5000/api/nowa-rodzina' 
  : 'http://10.0.2.2:5000/api/nowa-rodzina';

export default function Nowarodzina({ navigation, route }) {
  const { 
    valueTyp, setvalueTyp, 
    setvalueRola_W, 
    setvalueRola_R 
  } = useContext(ValueContext);
  
  const [typKomunikatu, setTyp] = useState('');

  const currentUser = route?.params?.user || getSessionUser();
  const userLogin = currentUser?.login || route?.params?.login || '';

  const [ifopen, setifopen] = useState(false);
  const [openTyp, setopenTyp] = useState(false);
  const [itemTyp, setitemTyp] = useState([
    { label: 'Rodzina', value: 'rodzina' },
    { label: 'Współlokatorzy', value: 'wspollokatorzy' },
  ]);

  const [kod, setkod] = useState(null);
  const [kodWpisany, setKodWpisany] = useState('');
  const [komunikat, setKomunikat] = useState('');
  const [check, setcheck] = useState(false);

  const generujKod = () => {
    const losowyKod = Math.random().toString(36).substring(2, 8);
    setkod(losowyKod);
  };

  const dolaczDoRodziny = async () => {
    if (!kodWpisany.trim()) {
      setKomunikat('Wpisz kod rodziny!');
      setTyp('error');
      return;
    }

    try {
      const response = await fetch(API_URL_DOLACZ, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          login: userLogin,
          kod_rodziny: kodWpisany.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setKomunikat(data.error || 'Taka rodzina nie istnieje!');
        setTyp('error');
      } else {
        // Rozpoznanie typu rodziny z odpowiedzi serwera
        const typZSerwera = (data.rodzina?.nazwa_rodziny || data.rodzina?.typ || 'rodzina').toLowerCase();
        
        // Automatyczne przypisanie roli przy dołączaniu:
        // dziecko dla 'rodzina', czlonek dla 'wspollokatorzy'
        const przypisanaRola = typZSerwera === 'rodzina' ? 'dziecko' : 'czlonek';

        // Aktualizacja stanu w ValueContext
        setvalueTyp(typZSerwera);
        if (typZSerwera === 'rodzina') {
          setvalueRola_R(przypisanaRola);
        } else {
          setvalueRola_W(przypisanaRola);
        }

        const updatedUser = {
          ...currentUser,
          kod_rodziny: kodWpisany.trim(),
          id_rodziny: data.rodzina?.id_rodziny,
          typ_rodziny: typZSerwera,
          rola: data.rola || przypisanaRola,
        };
        setSessionUser(updatedUser);

        setKomunikat(`Dołączono! Twoja rola to: ${updatedUser.rola}`);
        setTyp('poprawny');
        setTimeout(() => {
          navigation.navigate('Profil', { user: updatedUser });
        }, 1000);
      }
    } catch (err) {
      console.error('Błąd połączenia:', err);
      setKomunikat('Błąd połączenia z serwerem!');
      setTyp('error');
    }
  };

  const stworzNowaRodzine = async () => {
    if (!valueTyp) {
      setKomunikat('Wybierz typ rodziny!');
      setTyp('error');
      return;
    }

    if (!kod) {
      setKomunikat('Wygeneruj najpierw kod rodziny!');
      setTyp('error');
      return;
    }

    // Automatyczne przypisanie roli przy zakładaniu grupy:
    // rodzic dla 'rodzina', admin dla 'wspollokatorzy'
    const przypisanaRola = valueTyp === 'rodzina' ? 'rodzic' : 'admin';

    try {
      const response = await fetch(API_URL_NOWA, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          login: userLogin,
          nazwa_rodziny: valueTyp,
          kod_rodziny: kod,
          rola: przypisanaRola,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setKomunikat(data.error || 'Błąd tworzenia rodziny');
        setTyp('error');
      } else {
        // Aktualizacja stanu w ValueContext
        if (valueTyp === 'rodzina') {
          setvalueRola_R(przypisanaRola);
        } else {
          setvalueRola_W(przypisanaRola);
        }

        const updatedUser = { 
          ...currentUser, 
          kod_rodziny: kod,
          typ_rodziny: valueTyp,
          rola: przypisanaRola
        };
        setSessionUser(updatedUser);

        setKomunikat(`Stworzono grupę! Twoja rola to: ${przypisanaRola}`);
        setTyp('poprawny');
        setTimeout(() => {
          navigation.navigate('Profil', { user: updatedUser });
        }, 1000);
      }
    } catch (err) {
      console.error('Błąd połączenia:', err);
      setKomunikat('Błąd połączenia z serwerem!');
      setTyp('error');
    }
  };

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View style={styles.container}>
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.menuButton}
              onPress={() => setifopen(true)}>
              <Text style={styles.menuButtonText}>=</Text>
            </TouchableOpacity>
            <Text style={styles.whiteHeaderText}>Co Kto?</Text>
            <View style={{ width: 50, margin: 10 }} />
          </View>

          <View style={styles.body}>
            <Text style={styles.blackHeaderText}>Nowa rodzina</Text>
            
            <View style={styles.conteiner2}>
              <Checkbox
                style={styles.checkboxStyle}
                value={check}
                onValueChange={(val) => {
                  setcheck(val);
                  setKomunikat('');
                }}
                color={check ? '#4e1f08de' : 'black'}
              />
              <Text style={styles.normalText}>Załóż nową rodzinę</Text>
            </View>

            {check === false ? (
              <View style={{ alignItems: 'center', width: '100%' }}>
                <TextInput 
                  style={styles.inputText} 
                  placeholder="wpisz kod"
                  placeholderTextColor="#666"
                  value={kodWpisany}
                  onChangeText={setKodWpisany}
                />
                <TouchableOpacity style={styles.buttonContainer} onPress={dolaczDoRodziny}>
                  <Text style={styles.buttonText}>Potwierdź</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ alignItems: 'center', width: '100%', zIndex: 1000 }}>
                <Text style={styles.normalText}>Wybierz typ grupy:</Text>
                <View style={styles.dropdown}>
                  <DropDownPicker
                    open={openTyp}
                    value={valueTyp}
                    items={itemTyp}
                    setOpen={setopenTyp}
                    setValue={setvalueTyp}
                    setItems={setitemTyp}
                    style={styles.button3}
                    textStyle={styles.dropdownbutton}
                    placeholder="Wybierz Typ"
                    zIndex={3000}
                    zIndexInverse={1000}
                  />
                </View>

                <Text style={styles.normalText}>Twój kod rodziny:</Text>
                <TouchableOpacity onPress={generujKod} style={styles.buttonContainer}>
                  <Text style={styles.buttonText}>Pokaż kod</Text>
                </TouchableOpacity>

                {kod !== null && (
                  <View style={{ alignItems: 'center', width: '100%' }}>
                    <Text style={styles.normalText}>{kod}</Text>
                    <TouchableOpacity style={styles.buttonContainer} onPress={stworzNowaRodzine}>
                      <Text style={styles.buttonText}>Zatwierdź nową rodzinę</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}

            {komunikat !== '' && (
              <Text style={typKomunikatu === 'error' ? styles.error : styles.komunikaty}>
                {komunikat}
              </Text>
            )}
          </View>
        </View>
      </ScrollView>

      {ifopen ? (
        <Sidebar navigation={navigation} onClose={() => setifopen(false)} />
      ) : null}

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
  conteiner2: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    marginVertical: 10,
  },
  checkboxStyle: {
    marginRight: 10,
  },
  header: {
    width: '100%',
    backgroundColor: '#4e1f08de',
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 30,
  },
  normalText: {
    fontSize: 24,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
    marginTop: 10,
  },
  roleInfoText: {
    fontSize: 18,
    color: '#4e1f08de',
    fontWeight: 'bold',
    fontFamily: 'common font',
    marginBottom: 10,
  },
  codeDisplay: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#4e1f08de',
    fontFamily: 'common font',
    letterSpacing: 3,
    marginVertical: 5,
  },
  body: {
    flex: 1,
    backgroundColor: '#f1d1b7',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingBottom: 40,
    minHeight: 500,
  },
  whiteHeaderText: {
    flex: 1,
    fontWeight: 'bold',
    fontSize: 36,
    paddingBottom: 10,
    color: 'white',
    fontFamily: 'common font',
    textAlign: 'center',
  },
  blackHeaderText: {
    width: '100%',
    fontWeight: 'bold',
    fontSize: 36,
    marginVertical: 15,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
  },
  buttonContainer: {
    width: '80%',
    maxWidth: 300,
    backgroundColor: '#3a0e00bb',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    marginVertical: 15,
    shadowColor: 'black',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  buttonText: {
    fontSize: 22,
    color: 'white',
    fontFamily: 'common font',
    textAlign: 'center',
  },
  inputText: {
    borderWidth: 2,
    borderColor: '#313131',
    fontSize: 24,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
    padding: 10,
    margin: 10,
    width: '85%',
    maxWidth: 300,
    backgroundColor: 'white',
  },
  menuButton: {
    width: 50,
    height: 50,
    backgroundColor: '#3a0e00bb',
    alignItems: 'center',
    justifyContent: 'center',
    margin: 10,
  },
  menuButtonText: {
    fontSize: 30,
    color: 'black',
    fontFamily: 'common font',
  },
  dropdown: {
    zIndex: 998,
    width: '85%',
    maxWidth: 300,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 15,
  },
  error: {
    fontSize: 22,
    color: 'red',
    fontFamily: 'common font',
    textAlign: 'center',
    marginTop: 15,
  },
  komunikaty: {
    fontSize: 22,
    color: '#025e07',
    fontFamily: 'common font',
    textAlign: 'center',
    marginTop: 15,
  },
  dropdownbutton: {
    fontSize: 20,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
  },
  button3: {
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#313131',
  },
});