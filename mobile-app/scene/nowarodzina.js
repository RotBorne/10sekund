//import bibliotek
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

//import komponentów
import Sidebar from "../components/sidebar";
import { getSessionUser } from '../components/session';
import {styles} from '../components/normalStyle.js';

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
              style={styles.sidebarButton}
              onPress={() => setifopen(true)}>
              <Text style={styles.sidebarText}>...</Text>
            </TouchableOpacity>
            <Text style={styles.whiteHeaderText}>Co Kto?</Text>
          </View>

          <View style={styles.body}>            
            <View style={{flexDirection: 'row'}}>
              <Checkbox
                style={styles.checkBox}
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
              <View style={styles.panel}>                
                <Text style={styles.blackHeaderText}>Dołącz do rodziny</Text>
              <View style={{ alignItems: 'center', width: '100%' }}>
                <TextInput 
                  style={styles.inputText} 
                  placeholder="wpisz kod"
                  placeholderTextColor="#666"
                  value={kodWpisany}
                  onChangeText={setKodWpisany}
                />
                <TouchableOpacity style={styles.button} onPress={dolaczDoRodziny}>
                  <Text style={styles.buttonText}>Potwierdź</Text>
                </TouchableOpacity>
              </View>
              </View>
            ) : (
              <View style={styles.panel}>     
                <Text style={styles.blackHeaderText}>Nowa rodzina</Text>
              <View style={{ width: '100%' }}>
                <Text style={localStyles.dropdownText}>Wybierz typ grupy:</Text>
                <View style={localStyles.dropdown}>
                  <DropDownPicker
                    open={openTyp}
                    value={valueTyp}
                    items={itemTyp}
                    setOpen={setopenTyp}
                    setValue={setvalueTyp}
                    setItems={setitemTyp}
                    style={localStyles.dropdownButton}
                    textStyle={localStyles.dropdownText}
                    placeholder="Wybierz Typ"
                    zIndex={3000}
                    zIndexInverse={1000}
                  />
                </View>

                
                <TouchableOpacity onPress={generujKod} style={styles.button}>
                  <Text style={styles.buttonText}>Pokaż kod rodziny</Text>
                </TouchableOpacity>

                {kod !== null && (
                  <View style={{ alignItems: 'center', width: '100%' }}>
                    <Text style={localStyles.text}>Twój kod rodziny to:</Text>
                    <Text style={[localStyles.text,{letterSpacing:1}, {fontWeight: '600'}]}>{kod}</Text>
                    <TouchableOpacity style={styles.button} onPress={stworzNowaRodzine}>
                      <Text style={styles.buttonText}>Zatwierdź nową rodzinę</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
              </View>
            )}

            {komunikat !== '' && (
              <Text style={typKomunikatu === 'error' ? styles.error : styles.success}>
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

const localStyles = StyleSheet.create({
  dropdown: {
    zIndex:998,
    backgroundColor: '#ffc9a228',
    width: '100%',
    marginVertical: 15,
  },
  dropdownButton:{
    backgroundColor: '#ffc9a236',
  },
  dropdownText:{
    fontSize:20,
    fontFamily: 'common font',
    fontWeight: '400',    
    textAlign: 'center',
  },
  text:{
    textAlign: 'center',
    fontSize: 20,
    fontFamily: 'common font',
    margin:5,
  },
});