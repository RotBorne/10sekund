import { StatusBar } from 'expo-status-bar';
import {
  StyleSheet,
  Text,
  View,
  ImageBackground,
  TouchableOpacity,
  TextInput,
  ScrollView,
  FlatList,
  Platform,
} from 'react-native';
import { useFonts } from 'expo-font';
import { useState } from 'react';
import DropDownPicker from 'react-native-dropdown-picker';
import Checkbox from 'expo-checkbox';

import Sidebar from '../scene/sidebar';
import { getSessionUser, setSessionUser } from './session';

const API_BASE_URL = Platform.OS === 'web' 
  ? 'http://localhost:5000' 
  : 'http://10.0.2.2:5000';

const API_URL_DOLACZ = `${API_BASE_URL}/api/dolacz-rodzina`;
const API_URL_NOWA = `${API_BASE_URL}/api/nowa-rodzina`;
const API_URL_SPRAWDZ = `${API_BASE_URL}/api/rodzina`;

export default function Nowarodzina({ navigation, route }) {
  const currentUser = route?.params?.user || getSessionUser();
  const userLogin = currentUser?.login || route?.params?.login || '';

  const [ifopen, setifopen] = useState(false);

  // Tworzenie rodziny
  const [openTyp, setopenTyp] = useState(false);
  const [valueTyp, setvalueTyp] = useState('rodzina');
  const [itemTyp, setitemTyp] = useState([
    { label: 'Rodzina', value: 'rodzina' },
    { label: 'Współlokatorzy', value: 'wspollokatorzy' },
  ]);
  const [kod, setkod] = useState(null);

  // Dołączanie do rodziny
  const [kodWpisany, setKodWpisany] = useState('');
  const [rodzinaZnaleziona, setRodzinaZnaleziona] = useState(null);
  const [openRolaDolacz, setOpenRolaDolacz] = useState(false);
  const [valueRolaDolacz, setValueRolaDolacz] = useState(null);
  const [itemRolaDolacz, setItemRolaDolacz] = useState([]);

  const [komunikat, setKomunikat] = useState('');
  const [typ, setTyp] = useState('error');
  const [check, setcheck] = useState(false);

  const generujKod = () => {
    const losowyKod = Math.random().toString(36).substring(2, 8);
    setkod(losowyKod);
  };

  const zmianakodu = () => {
    generujKod();
  };

  const sprawdzKodRodziny = async (kodDoSprawdzenia) => {
    const kodDoWeryfikacji = (kodDoSprawdzenia !== undefined ? kodDoSprawdzenia : kodWpisany).trim();
    if (!kodDoWeryfikacji) {
      setKomunikat('Wpisz kod rodziny!');
      setTyp('error');
      setRodzinaZnaleziona(null);
      return;
    }

    try {
      const response = await fetch(`${API_URL_SPRAWDZ}/${kodDoWeryfikacji}`);
      const data = await response.json();

      if (!response.ok) {
        setKomunikat(data.error || 'Taka rodzina nie istnieje!');
        setTyp('error');
        setRodzinaZnaleziona(null);
        setValueRolaDolacz(null);
      } else {
        setRodzinaZnaleziona(data);
        setKomunikat('');
        setValueRolaDolacz(null);
        if (data.typ_rodziny === 'wspollokatorzy') {
          setItemRolaDolacz([
            { label: 'Administrator', value: 'admin' },
            { label: 'Członek', value: 'czlonek' },
          ]);
        } else {
          setItemRolaDolacz([
            { label: 'Rodzic', value: 'rodzic' },
            { label: 'Dziecko', value: 'dziecko' },
          ]);
        }
      }
    } catch (err) {
      console.error('Błąd wyszukiwania:', err);
      setKomunikat('Błąd połączenia z serwerem!');
      setTyp('error');
      setRodzinaZnaleziona(null);
    }
  };

  const dolaczDoRodziny = async () => {
    if (!kodWpisany.trim()) {
      setKomunikat('Wpisz kod rodziny!');
      setTyp('error');
      return;
    }

    if (!rodzinaZnaleziona) {
      setKomunikat('Najpierw sprawdź kod rodziny!');
      setTyp('error');
      return;
    }

    if (!valueRolaDolacz) {
      setKomunikat('Wybierz rolę!');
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
          rola: valueRolaDolacz,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setKomunikat(data.error || 'Błąd dołączania do rodziny!');
        setTyp('error');
      } else {
        const updatedUser = { 
          ...currentUser, 
          kod_rodziny: kodWpisany.trim(),
          typ_mieszkanca: valueRolaDolacz,
          id_rodziny: data.rodzina?.id_rodziny || currentUser?.id_rodziny,
        };
        setSessionUser(updatedUser);
        setKomunikat('Dołączono do rodziny!');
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
    if (!kod) {
      setKomunikat('Wygeneruj najpierw kod rodziny!');
      setTyp('error');
      return;
    }

    try {
      const response = await fetch(API_URL_NOWA, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          login: userLogin,
          nazwa_rodziny: valueTyp || 'rodzina',
          kod_rodziny: kod,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setKomunikat(data.error || 'Błąd tworzenia rodziny');
        setTyp('error');
      } else {
        const updatedUser = { 
          ...currentUser, 
          kod_rodziny: kod,
          typ_mieszkanca: 'admin',
          id_rodziny: data.id_rodziny,
        };
        setSessionUser(updatedUser);
        setKomunikat('Stworzono nową rodzinę!');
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
    <ScrollView>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => setifopen(true)}>
            <Text style={styles.normalText}>=</Text>
          </TouchableOpacity>
          <Text style={styles.whiteHeaderText}> Co Kto?</Text>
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
                setRodzinaZnaleziona(null);
                setValueRolaDolacz(null);
              }}
              color={check ? '#4e1f08de':'black'}
            />
            <Text style={styles.normalText}>Załóż nową rodzine</Text>
            </View>
            {check === false ? (
            <View style={{ alignItems: 'center', width: '100%' }}>
              <TextInput 
                style={styles.inputText} 
                placeholder="wpisz kod"
                value={kodWpisany}
                onChangeText={(text) => {
                  setKodWpisany(text);
                  setRodzinaZnaleziona(null);
                  setValueRolaDolacz(null);
                  setKomunikat('');
                  if (text.trim().length === 6) {
                    sprawdzKodRodziny(text.trim());
                  }
                }}
              />
              <TouchableOpacity onPress={() => sprawdzKodRodziny()} style={styles.button2}>
                <Text style={styles.normalText}> Sprawdź kod </Text>
              </TouchableOpacity>

              {rodzinaZnaleziona && (
                <View style={{ alignItems: 'center', width: '100%' }}>
                  <Text style={[styles.blackHeaderText, { marginTop: 10, fontSize: 32 }]}>
                    {rodzinaZnaleziona.typ_rodziny === 'wspollokatorzy' ? 'Współlokatorzy' : 'Rodzina'}
                  </Text>

                  <Text style={styles.normalText}>Wybierz role:</Text>
                  <View style={styles.dropdown}>
                    <DropDownPicker
                      open={openRolaDolacz}
                      value={valueRolaDolacz}
                      items={itemRolaDolacz}
                      setOpen={setOpenRolaDolacz}
                      setValue={setValueRolaDolacz}
                      setItems={setItemRolaDolacz}
                      style={styles.button3}
                      textStyle={styles.dropdownbutton}
                      placeholder="Wybierz role"
                      listMode="SCROLLVIEW"
                    />
                  </View>

                  <TouchableOpacity onPress={dolaczDoRodziny} style={styles.button2}>
                    <Text style={styles.normalText}> Potwierdź </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
            ) : (
            <View style={{ alignItems: 'center', width: '100%' }}>
              <Text style={styles.normalText}>Wybierz typ rodziny:</Text>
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
                  listMode="SCROLLVIEW"
                />
              </View>

              <Text style={styles.normalText}> Twój kod rodziny: </Text>
              <TouchableOpacity onPress={zmianakodu} style={styles.button2}>
                <Text style={styles.normalText}> pokaż kod </Text>
              </TouchableOpacity>

              {kod !== null && (
                <View style={{ alignItems: 'center', width: '100%' }}>
                  <Text style={styles.normalText}>{kod}</Text>
                  <TouchableOpacity onPress={stworzNowaRodzine}>
                    <Text style={styles.button2}> Zatwierdź nową rodzinę </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
            )}

            {komunikat !== '' && (
              <Text style={typ === 'error' ? styles.error : styles.komunikaty}>
                {komunikat}
              </Text>
            )}
        </View>
      </View>
      {ifopen ? (
        <Sidebar navigation={navigation} onClose={() => setifopen(false)} />
      ) : null}
      <StatusBar style="auto" />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignContent: 'center',
    minHeight: 800,
  },
  conteiner2: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    marginVertical: 10,
  },
  checkboxStyle:{
    marginRight: 10,
  },
  header: {
    width: '100%',
    backgroundColor: '#4e1f08de',
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'flex-start',
    paddingTop: 30,
  },
  normalText: {
    fontSize: 30,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'left',
    marginTop: 20,
  },
  body: {
    flex: 1,
    backgroundColor: '#f1d1b7',
    alignItems: 'center',
    justifyContent: 'flex-start',
    minHeight: 500,
  },
  whiteHeaderText: {
    flex: 1,
    fontWeight: 'bold',
    fontSize: 40,
    paddingBottom: 10,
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
  button2: {
    fontSize: 30,
    width: '60%',
    backgroundColor: '#3a0e00bb',
    alignItems: 'center',
    justifyContent: 'center',
    margin: 30,
    shadowColor: 'black',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  inputText: {
    borderWidth: 2,
    borderColor: '#313131',
    fontSize: 30,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
    padding: 5,
    margin: 5,
    minWidth: 200,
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
  dropdown: {
    zIndex: 998,
    alignItems: 'center',
    textAlign: 'center',
    justifyContent: 'center',
    margin: 30,
  },
  error: {
    fontSize: 25,
    color: 'red',
    fontFamily: 'common font',
    textAlign: 'center',
    marginTop: 10,
  },
  komunikaty: {
    fontSize: 25,
    color: '#025e07',
    fontFamily: 'common font',
    textAlign: 'center',
    marginTop: 10,
  },
  dropdownbutton: {
    fontSize: 30,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
  },
  button3:{
    fontSize: 30,
    backgroundColor:'#3a0e00bb',
    alignItems:'center',
    justifyContent: 'center',
    shadowColor: 'black',
    shadowOffset:{width: 2, height: 20},
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
});
