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
import { useState, useRef } from 'react';
import DropDownPicker from 'react-native-dropdown-picker';
import Checkbox from 'expo-checkbox';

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

  // Tworzenie rodziny
  const [openTyp, setopenTyp] = useState(false);
  const [valueTyp, setvalueTyp] = useState('rodzina');
  const [itemTyp, setitemTyp] = useState([
    { label: 'Rodzina', value: 'rodzina' },
    { label: 'Współlokatorzy', value: 'wspollokatorzy' },
  ]);
  const [kod, setkod] = useState(null);

  // Dołączanie do rodziny (automatyczne sprawdzanie kodu bez przycisku "Sprawdź kod")
  const [kodWpisany, setKodWpisany] = useState('');
  const [rodzinaZnaleziona, setRodzinaZnaleziona] = useState(null);
  const [openRolaDolacz, setOpenRolaDolacz] = useState(false);
  const [valueRolaDolacz, setValueRolaDolacz] = useState(null);
  const [itemRolaDolacz, setItemRolaDolacz] = useState([]);

  const [komunikat, setKomunikat] = useState('');
  const [typ, setTyp] = useState('error');
  const [check, setcheck] = useState(false);
  const debounceRef = useRef(null);

  const generujKod = () => {
    const losowyKod = Math.random().toString(36).substring(2, 8);
    setkod(losowyKod);
  };

  const sprawdzKodRodziny = async (kodDoWeryfikacji) => {
    const czystyKod = (kodDoWeryfikacji || '').trim();
    if (!czystyKod) {
      setRodzinaZnaleziona(null);
      setKomunikat('');
      return;
    }

    try {
      const response = await fetch(`${API_URL_SPRAWDZ}/${czystyKod}`);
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

  const handleKodChange = (text) => {
    setKodWpisany(text);
    setRodzinaZnaleziona(null);
    setValueRolaDolacz(null);
    setKomunikat('');

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    const trimmed = text.trim();
    if (trimmed.length >= 6) {
      sprawdzKodRodziny(trimmed);
    } else if (trimmed.length >= 3) {
      debounceRef.current = setTimeout(() => {
        sprawdzKodRodziny(trimmed);
      }, 450);
    }
  };

  const dolaczDoRodziny = async () => {
    if (!kodWpisany.trim()) {
      setKomunikat('Wpisz kod rodziny!');
      setTyp('error');
      return;
    }

    if (!rodzinaZnaleziona) {
      setKomunikat('Nie znaleziono rodziny o podanym kodzie!');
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
        }, 800);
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
        }, 800);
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
    <View style={styles.container}>
      <View style={styles.topHeader}>
        <Text style={styles.brandLogo}>Co Kto?</Text>
      </View>

      <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.body}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            {check ? 'Nowa rodzina' : 'Dołącz do rodziny'}
          </Text>

          <TouchableOpacity
            style={styles.checkboxRow}
            onPress={() => {
              const val = !check;
              setcheck(val);
              setKomunikat('');
              setRodzinaZnaleziona(null);
              setValueRolaDolacz(null);
            }}
          >
            <Checkbox
              style={styles.checkboxStyle}
              value={check}
              onValueChange={(val) => {
                setcheck(val);
                setKomunikat('');
                setRodzinaZnaleziona(null);
                setValueRolaDolacz(null);
              }}
              color={check ? '#4b72d6' : undefined}
            />
            <Text style={styles.checkboxLabel}>Załóż nową rodzinę</Text>
          </TouchableOpacity>

          {check === false ? (
            <View style={{ width: '100%' }}>
              <Text style={styles.label}>Kod rodziny:</Text>
              <TextInput
                style={styles.inputText}
                placeholder="Wpisz kod rodziny"
                placeholderTextColor="#9ca3af"
                value={kodWpisany}
                onChangeText={handleKodChange}
                autoCapitalize="none"
              />

              {rodzinaZnaleziona && (
                <View style={{ width: '100%', marginTop: 14, zIndex: 2000 }}>
                  <View style={styles.foundBadge}>
                    <Text style={styles.foundBadgeText}>
                      {rodzinaZnaleziona.typ_rodziny === 'wspollokatorzy' ? 'Współlokatorzy' : 'Rodzina'}
                    </Text>
                  </View>

                  <Text style={styles.label}>Wybierz rolę:</Text>
                  <View style={{ zIndex: 2000 }}>
                    <DropDownPicker
                      open={openRolaDolacz}
                      value={valueRolaDolacz}
                      items={itemRolaDolacz}
                      setOpen={setOpenRolaDolacz}
                      setValue={setValueRolaDolacz}
                      setItems={setItemRolaDolacz}
                      style={styles.dropdownStyle}
                      textStyle={styles.dropdownText}
                      dropDownContainerStyle={styles.dropdownContainer}
                      placeholder="Wybierz rolę"
                      listMode="SCROLLVIEW"
                    />
                  </View>

                  <TouchableOpacity onPress={dolaczDoRodziny} style={styles.primaryBtn}>
                    <Text style={styles.primaryBtnText}>Potwierdź</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ) : (
            <View style={{ width: '100%', zIndex: 2000 }}>
              <Text style={styles.label}>Wybierz typ rodziny:</Text>
              <View style={{ zIndex: 2000 }}>
                <DropDownPicker
                  open={openTyp}
                  value={valueTyp}
                  items={itemTyp}
                  setOpen={setopenTyp}
                  setValue={setvalueTyp}
                  setItems={setitemTyp}
                  style={styles.dropdownStyle}
                  textStyle={styles.dropdownText}
                  dropDownContainerStyle={styles.dropdownContainer}
                  placeholder="Wybierz Typ"
                  listMode="SCROLLVIEW"
                />
              </View>

              <Text style={[styles.label, { marginTop: 14 }]}>Twój kod rodziny:</Text>
              <TouchableOpacity onPress={generujKod} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>Wygeneruj kod</Text>
              </TouchableOpacity>

              {kod !== null && (
                <View style={{ width: '100%', marginTop: 14 }}>
                  <View style={styles.codeBox}>
                    <Text style={styles.codeText}>{kod}</Text>
                  </View>
                  <TouchableOpacity onPress={stworzNowaRodzine} style={styles.primaryBtn}>
                    <Text style={styles.primaryBtnText}>Zatwierdź nową rodzinę</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {komunikat !== '' && (
            <Text style={typ === 'error' ? styles.error : styles.success}>
              {komunikat}
            </Text>
          )}
        </View>
      </ScrollView>

      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#89a8e6',
  },
  topHeader: {
    width: '100%',
    backgroundColor: '#ffffff',
    paddingTop: 38,
    paddingBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 4,
  },
  brandLogo: {
    fontSize: 28,
    fontWeight: '800',
    color: '#4b72d6',
    fontFamily: 'common font',
  },
  bodyScroll: {
    flex: 1,
    backgroundColor: '#89a8e6',
  },
  body: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 30,
    paddingHorizontal: 16,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 26,
    shadowColor: '#1e3a8a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 6,
  },
  cardTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#111827',
    fontFamily: 'common font',
    textAlign: 'center',
    marginBottom: 16,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5fd',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  checkboxStyle: {
    marginRight: 10,
  },
  checkboxLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    fontFamily: 'common font',
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    color: '#374151',
    fontFamily: 'common font',
    marginTop: 6,
    marginBottom: 6,
  },
  inputText: {
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    fontSize: 18,
    color: '#111827',
    fontFamily: 'common font',
    textAlign: 'center',
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  foundBadge: {
    backgroundColor: '#dbe6f8',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  foundBadgeText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1e3a8a',
    fontFamily: 'common font',
  },
  dropdownStyle: {
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
  },
  dropdownText: {
    fontSize: 16,
    color: '#111827',
    fontFamily: 'common font',
  },
  dropdownContainer: {
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    borderRadius: 12,
  },
  codeBox: {
    backgroundColor: '#f1f5fd',
    borderWidth: 1.5,
    borderColor: '#4b72d6',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  codeText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1e3a8a',
    letterSpacing: 2,
    fontFamily: 'common font',
  },
  primaryBtn: {
    backgroundColor: '#4b72d6',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 18,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
    fontFamily: 'common font',
  },
  secondaryBtn: {
    backgroundColor: '#f1f5fd',
    borderWidth: 1.5,
    borderColor: '#4b72d6',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#4b72d6',
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'common font',
  },
  error: {
    fontSize: 14,
    color: '#ef4444',
    fontFamily: 'common font',
    textAlign: 'center',
    marginTop: 12,
    fontWeight: '600',
  },
  success: {
    fontSize: 14,
    color: '#16a34a',
    fontFamily: 'common font',
    textAlign: 'center',
    marginTop: 12,
    fontWeight: '700',
  },
});
