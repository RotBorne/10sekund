import { StatusBar } from 'expo-status-bar';
import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  TextInput, 
  ScrollView, 
  Platform,
  Modal
} from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useEffect } from 'react';
import Checkbox from 'expo-checkbox';
import DropDownPicker from 'react-native-dropdown-picker';

import Sidebar from "../scene/sidebar";
import { getSessionUser, setSessionUser } from './session';

const API_URL = Platform.OS === 'web' 
  ? 'http://localhost:5000' 
  : 'http://10.0.2.2:5000';

// Paleta kolorów dla okrągłych awatarów domowników
const AVATAR_COLORS = [
  '#6b3727', // ciepły brąz
  '#2e5d34', // butelkowa zieleń
  '#5d3a6e', // fiolet
  '#a0522d', // siena
  '#2c5d63', // morski
  '#8B0000', // bordowy
  '#b8860b', // ciemny złoty
];

const DNI_TYGODNIA_OPCJE = [
  { id: 'PON', skrot: 'PON', nazwa: 'Poniedziałek' },
  { id: 'WT', skrot: 'WT', nazwa: 'Wtorek' },
  { id: 'ŚR', skrot: 'ŚR', nazwa: 'Środa' },
  { id: 'CZW', skrot: 'CZW', nazwa: 'Czwartek' },
  { id: 'PT', skrot: 'PT', nazwa: 'Piątek' },
  { id: 'SOB', skrot: 'SOB', nazwa: 'Sobota' },
  { id: 'ND', skrot: 'ND', nazwa: 'Niedziela' },
];

const formatujDatePL = (d) => {
  const dzien = String(d.getDate()).padStart(2, '0');
  const miesiac = String(d.getMonth() + 1).padStart(2, '0');
  const rok = d.getFullYear();
  return `${dzien}.${miesiac}.${rok}`;
};

export default function Zadania({ navigation, route }) {
  const [ifopen, setifopen] = useState(false);
  const currentUser = route?.params?.user || getSessionUser();
  const userLogin = currentUser?.login || route?.params?.login || '';
  const [idRodziny, setIdRodziny] = useState(currentUser?.id_rodziny || null);

  const [nazwaRodziny, setNazwaRodziny] = useState('TWOJA RODZINA');
  const [czlonkowie, setCzlonkowie] = useState([]);
  const [obowiazki, setObowiazki] = useState([]);
  const [komunikat, setKomunikat] = useState('');

  // Stan modala dodawania obowiązku
  const [pokazModal, setPokazModal] = useState(false);
  const [nazwaNowegoZadania, setNazwaNowegoZadania] = useState('');
  const [typPowtarzania, setTypPowtarzania] = useState('dni_tygodnia'); // 'dni_tygodnia' | 'co_ile_dni'
  const [wybraneDni, setWybraneDni] = useState(['PON']);

  // Nowy wybór interwału (zgodnie ze szkicem)
  const [liczbaWpisana, setLiczbaWpisana] = useState('1');
  const [openJednostka, setOpenJednostka] = useState(false);
  const [jednostka, setJednostka] = useState('tygodnie'); // 'dni' | 'tygodnie' | 'miesiace'
  const [itemJednostki, setItemJednostki] = useState([
    { label: 'dni', value: 'dni' },
    { label: 'tygodnie', value: 'tygodnie' },
    { label: 'miesiące', value: 'miesiace' },
  ]);
  const [dataRozpoczecia, setDataRozpoczecia] = useState(formatujDatePL(new Date()));

  const [wybraniUczestnicy, setWybraniUczestnicy] = useState([]);

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  // Pobranie danych rodziny, członków i istniejących obowiązków
  const zaladujDane = async () => {
    let resolvedIdRodziny = idRodziny;

    // Zabezpieczenie: jeśli w sesji brak id_rodziny, dociągamy pełne dane z bazy po loginie
    if (!resolvedIdRodziny && userLogin) {
      try {
        const resUser = await fetch(`${API_URL}/api/uzytkownik-pelne-dane/${userLogin}`);
        if (resUser.ok) {
          const userData = await resUser.json();
          if (userData.id_rodziny) {
            resolvedIdRodziny = userData.id_rodziny;
            setIdRodziny(userData.id_rodziny);
            setSessionUser({ ...currentUser, ...userData });
          }
          if (userData.nazwa_rodziny) {
            setNazwaRodziny(userData.nazwa_rodziny);
          }
        }
      } catch (errUser) {
        console.error('Błąd dociągania danych użytkownika:', errUser);
      }
    }

    if (!resolvedIdRodziny) {
      console.log('Brak id_rodziny dla zalogowanego użytkownika');
      return;
    }

    try {
      // 1. Nazwa rodziny
      const resRodzina = await fetch(`${API_URL}/api/rodzina-info/${resolvedIdRodziny}`);
      if (resRodzina.ok) {
        const dataR = await resRodzina.json();
        setNazwaRodziny(dataR.nazwa_rodziny || `DOM NR ${resolvedIdRodziny}`);
      }

      // 2. Członkowie rodziny
      const resCzlonkowie = await fetch(`${API_URL}/api/rodzina/${resolvedIdRodziny}/czlonkowie`);
      if (resCzlonkowie.ok) {
        const dataC = await resCzlonkowie.json();
        setCzlonkowie(dataC);
        // Domyślnie zaznaczamy wszystkich znalezionych członków rodziny
        setWybraniUczestnicy(dataC.map((c) => c.id_uzytkownika));
      }

      // 3. Obowiązki
      const resObowiazki = await fetch(`${API_URL}/api/obowiazki/${resolvedIdRodziny}`);
      if (resObowiazki.ok) {
        const dataO = await resObowiazki.json();
        setObowiazki(dataO);
      }
    } catch (err) {
      console.error('Błąd pobierania danych:', err);
    }
  };

  useEffect(() => {
    zaladujDane();
  }, [idRodziny, userLogin]);

  // Przełączanie zaznaczenia dnia tygodnia
  const toggleDzien = (skrot) => {
    if (wybraneDni.includes(skrot)) {
      if (wybraneDni.length > 1) {
        setWybraneDni(wybraneDni.filter((d) => d !== skrot));
      }
    } else {
      setWybraneDni([...wybraneDni, skrot]);
    }
  };

  // Przełączanie uczestnika
  const toggleUczestnik = (idUzytkownika) => {
    if (wybraniUczestnicy.includes(idUzytkownika)) {
      setWybraniUczestnicy(wybraniUczestnicy.filter((id) => id !== idUzytkownika));
    } else {
      setWybraniUczestnicy([...wybraniUczestnicy, idUzytkownika]);
    }
  };

  // Zapis nowego obowiązku z rotacyjnym przydziałem w kalendarzu
  const dodajObowiazek = async () => {
    if (!nazwaNowegoZadania.trim()) {
      setKomunikat('Wpisz nazwę zadania!');
      return;
    }

    if (wybraniUczestnicy.length === 0) {
      setKomunikat('Wybierz co najmniej jedną osobę!');
      return;
    }

    const payload = {
      id_rodziny: idRodziny,
      nazwa_obowiazku: nazwaNowegoZadania.trim().toUpperCase(),
      typ_powtarzania: typPowtarzania,
      dni_tygodnia: typPowtarzania === 'dni_tygodnia' ? wybraneDni.join(', ') : null,
      liczba: parseInt(liczbaWpisana, 10) || 1,
      jednostka: jednostka,
      data_rozpoczecia: dataRozpoczecia,
      uczestnicy: wybraniUczestnicy,
    };

    try {
      const response = await fetch(`${API_URL}/api/obowiazki`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        setNazwaNowegoZadania('');
        setPokazModal(false);
        setKomunikat('');
        zaladujDane();
      } else {
        setKomunikat(data.error || 'Błąd zapisu obowiązku');
      }
    } catch (err) {
      console.error('Błąd połączenia:', err);
      setKomunikat('Błąd połączenia z serwerem!');
    }
  };

  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={styles.container}>
        {/* NAGŁÓWEK GŁÓWNY */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.menuButton} onPress={() => setifopen(true)}>
            <Text style={styles.normalText}>=</Text>
          </TouchableOpacity>
          <Text style={styles.whiteHeaderText}> Co Kto?</Text>
        </View>

        <View style={styles.body}>
          {/* BANER Z NAZWĄ RODZINY / DOMU */}
          <View style={styles.bannerContainer}>
            <Text style={styles.bannerText}>
              OBOWIĄZKI: {nazwaRodziny.toUpperCase()}
            </Text>
          </View>

          {/* LISTA KAFELKÓW OBOWIĄZKÓW */}
          <View style={{ width: '92%', marginTop: 10 }}>
            {obowiazki.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>Brak zdefiniowanych obowiązków.</Text>
                <Text style={[styles.emptyText, { fontSize: 20, marginTop: 5 }]}>
                  Kliknij przycisk „+ DODAJ” poniżej, aby utworzyć zadanie z rotacją domowników!
                </Text>
              </View>
            ) : (
              obowiazki.map((obowiazek) => {
                const uczestnicyZadania = (obowiazek.uczestnicy || []).map((id) =>
                  czlonkowie.find((c) => c.id_uzytkownika === id)
                ).filter(Boolean);

                return (
                  <View key={obowiazek.id_obowiazku} style={styles.card}>
                    {/* LEWA STRONA: NAZWA ORAZ PLAKIETKA POWTARZALNOŚCI */}
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={styles.cardTitle}>
                        {obowiazek.nazwa_obowiazku}
                      </Text>

                      <View style={styles.badgeRepetition}>
                        <Text style={styles.badgeText}>
                          📅 {obowiazek.dni_tygodnia || 'CYKLICZNIE'}
                        </Text>
                      </View>
                    </View>

                    {/* PRAWA STRONA: OKRĄGŁE AWATARY DOMOWNIKÓW */}
                    <View style={styles.avatarsRow}>
                      {uczestnicyZadania.map((czlonek) => {
                        const avatarColor = AVATAR_COLORS[czlonek.id_uzytkownika % AVATAR_COLORS.length];
                        const initials = (czlonek.login || 'U').substring(0, 2).toUpperCase();

                        return (
                          <View
                            key={czlonek.id_uzytkownika}
                            style={[styles.avatarCircle, { backgroundColor: avatarColor }]}
                          >
                            <Text style={styles.avatarText}>{initials}</Text>
                          </View>
                        );
                      })}
                    </View>
                  </View>
                );
              })
            )}
          </View>

          {/* PRZYCISK + DODAJ (NA DOLE) */}
          <View style={styles.bottomBar}>
            <TouchableOpacity 
              style={styles.addButton}
              onPress={() => {
                setNazwaNowegoZadania('');
                setKomunikat('');
                zaladujDane();
                setPokazModal(true);
              }}
            >
              <Text style={styles.addButtonText}>+ DODAJ</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* WYSKAKUJĄCE OKIENKO: DODAJ OBOWIĄZEK (NAD WSZYSTKIM) */}
      <Modal
        visible={pokazModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setPokazModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={[styles.blackHeaderText, { fontSize: 30, marginBottom: 12 }]}>
              Dodaj obowiązek
            </Text>

            {/* NAZWA ZADANIA */}
            <Text style={styles.modalLabel}>Nazwa zadania:</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="np. Odkurzanie, Podlewanie, Śmieci"
              placeholderTextColor="#777"
              value={nazwaNowegoZadania}
              onChangeText={setNazwaNowegoZadania}
            />

            {/* PRZEŁĄCZNIK TYPU POWTARZANIA */}
            <Text style={styles.modalLabel}>Powtarzalność:</Text>
            <View style={styles.toggleContainer}>
              <TouchableOpacity
                style={[
                  styles.toggleButton,
                  typPowtarzania === 'dni_tygodnia' && styles.toggleButtonActive,
                ]}
                onPress={() => setTypPowtarzania('dni_tygodnia')}
              >
                <Text
                  style={[
                    styles.toggleText,
                    typPowtarzania === 'dni_tygodnia' && styles.toggleTextActive,
                  ]}
                >
                  DNI TYGODNIA
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.toggleButton,
                  { borderLeftWidth: 2, borderColor: '#000' },
                  typPowtarzania === 'co_ile_dni' && styles.toggleButtonActive,
                ]}
                onPress={() => setTypPowtarzania('co_ile_dni')}
              >
                <Text
                  style={[
                    styles.toggleText,
                    typPowtarzania === 'co_ile_dni' && styles.toggleTextActive,
                  ]}
                >
                  CO ILE...
                </Text>
              </TouchableOpacity>
            </View>

            {/* OPCJE DLA DNI TYGODNIA */}
            {typPowtarzania === 'dni_tygodnia' ? (
              <View style={styles.daysRow}>
                {DNI_TYGODNIA_OPCJE.map((dzien) => {
                  const isSelected = wybraneDni.includes(dzien.skrot);
                  return (
                    <TouchableOpacity
                      key={dzien.id}
                      style={[styles.dayButton, isSelected && styles.dayButtonActive]}
                      onPress={() => toggleDzien(dzien.skrot)}
                    >
                      <Text style={[styles.dayButtonText, isSelected && styles.dayButtonTextActive]}>
                        {dzien.skrot}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : (
              /* NOWY WYBÓR WG SZKICU: LICZBA + ROZWIJANA LISTA + DATA ROZPOCZĘCIA */
              <View style={{ marginTop: 8, zIndex: 3000 }}>
                {/* RZĄD 1: LICZBA (LEWA) + ROZWIJA SIĘ (PRAWA) */}
                <View style={{ flexDirection: 'row', alignItems: 'center', zIndex: 3000 }}>
                  <View style={{ width: '32%', marginRight: 10 }}>
                    <TextInput
                      style={[styles.modalInput, { textAlign: 'center', fontSize: 24, fontWeight: 'bold' }]}
                      placeholder="1"
                      placeholderTextColor="#777"
                      keyboardType="numeric"
                      value={liczbaWpisana}
                      onChangeText={setLiczbaWpisana}
                    />
                  </View>

                  <View style={{ flex: 1, zIndex: 3000 }}>
                    <DropDownPicker
                      open={openJednostka}
                      value={jednostka}
                      items={itemJednostki}
                      setOpen={setOpenJednostka}
                      setValue={setJednostka}
                      setItems={setItemJednostki}
                      style={styles.dropdownPickerStyle}
                      textStyle={styles.dropdownPickerText}
                      dropDownContainerStyle={styles.dropdownContainerStyle}
                      placeholder="wybierz"
                      listMode="SCROLLVIEW"
                      zIndex={3000}
                      zIndexInverse={1000}
                    />
                  </View>
                </View>

                {/* RZĄD 2: DATA ROZPOCZĘCIA */}
                <Text style={[styles.modalLabel, { marginTop: 10 }]}>Data rozpoczęcia:</Text>
                <TextInput
                  style={[styles.modalInput, { fontSize: 20 }]}
                  placeholder="DD.MM.YYYY"
                  placeholderTextColor="#777"
                  value={dataRozpoczecia}
                  onChangeText={setDataRozpoczecia}
                />
              </View>
            )}

            {/* WYBÓR OSÓB DO ROTACJI */}
            <Text style={[styles.modalLabel, { marginTop: 12 }]}>
              Osoby biorące udział (rotacyjnie):
            </Text>
            <View style={styles.membersContainer}>
              {czlonkowie.length === 0 ? (
                <Text style={{ fontSize: 16, color: '#666', textAlign: 'center', padding: 8 }}>
                  Wczytywanie listy domowników...
                </Text>
              ) : (
                czlonkowie.map((czlonek) => {
                  const isChecked = wybraniUczestnicy.includes(czlonek.id_uzytkownika);
                  return (
                    <TouchableOpacity
                      key={czlonek.id_uzytkownika}
                      style={styles.memberCheckboxRow}
                      onPress={() => toggleUczestnik(czlonek.id_uzytkownika)}
                    >
                      <Checkbox
                        value={isChecked}
                        onValueChange={() => toggleUczestnik(czlonek.id_uzytkownika)}
                        color={isChecked ? '#4e1f08de' : undefined}
                        style={{ marginRight: 10 }}
                      />
                      <Text style={styles.memberLoginText}>
                        @{czlonek.login}
                      </Text>
                      <Text style={styles.memberRoleText}>
                        ({czlonek.typ_mieszkanca || 'domownik'})
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>

            {komunikat !== '' && (
              <Text style={styles.errorText}>{komunikat}</Text>
            )}

            {/* PRZYCISKI ZAPISU I ANULUJ */}
            <TouchableOpacity 
              style={[styles.modalActionButton, { backgroundColor: '#3a0e00bb' }]} 
              onPress={dodajObowiazek}
            >
              <Text style={styles.modalActionText}>Zapisz obowiązek</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.modalActionButton, { backgroundColor: '#555', marginTop: 8 }]} 
              onPress={() => setPokazModal(false)}
            >
              <Text style={[styles.modalActionText, { fontSize: 20 }]}>Anuluj</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {ifopen ? <Sidebar navigation={navigation} onClose={() => setifopen(false)} /> : null}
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
    fontSize: 36,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
  },
  body: {
    flex: 1,
    backgroundColor: '#f1d1b7',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingBottom: 40,
    minHeight: 650,
  },
  bannerContainer: {
    width: '92%',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 2,
    borderColor: '#3a0e00',
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginTop: 15,
    borderRadius: 6,
    alignSelf: 'center',
  },
  bannerText: {
    fontSize: 26,
    fontWeight: 'bold',
    fontFamily: 'common font',
    color: '#3a0e00',
    textAlign: 'left',
  },
  card: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 2,
    borderColor: '#3a0e00',
    borderRadius: 8,
    padding: 15,
    marginVertical: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    fontFamily: 'common font',
    color: '#000',
    marginBottom: 8,
  },
  badgeRepetition: {
    backgroundColor: '#dfc1a8',
    borderWidth: 1,
    borderColor: '#b1795d',
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 10,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 18,
    fontWeight: 'bold',
    fontFamily: 'common font',
    color: '#3a0e00',
  },
  avatarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: -8,
    borderWidth: 2,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 1, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 2,
  },
  avatarText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
    fontFamily: 'common font',
  },
  bottomBar: {
    width: '92%',
    alignItems: 'flex-start',
    marginTop: 20,
  },
  addButton: {
    borderWidth: 2,
    borderColor: '#4e1f08de',
    borderStyle: 'dashed',
    backgroundColor: 'rgba(78, 31, 8, 0.15)',
    paddingVertical: 10,
    paddingHorizontal: 22,
    borderRadius: 6,
  },
  addButtonText: {
    fontSize: 24,
    fontWeight: 'bold',
    fontFamily: 'common font',
    color: '#4e1f08de',
  },
  emptyContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    borderWidth: 1,
    borderColor: '#3a0e00',
    padding: 20,
    borderRadius: 8,
    marginTop: 10,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 24,
    fontFamily: 'common font',
    color: '#444',
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 15,
  },
  modalBox: {
    width: '95%',
    maxWidth: 500,
    backgroundColor: '#f1d1b7',
    borderWidth: 3,
    borderColor: '#3a0e00',
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 10,
  },
  modalLabel: {
    fontSize: 20,
    fontWeight: 'bold',
    fontFamily: 'common font',
    color: '#000',
    marginTop: 10,
    marginBottom: 4,
  },
  modalInput: {
    borderWidth: 2,
    borderColor: '#313131',
    backgroundColor: '#fff',
    fontSize: 22,
    fontFamily: 'common font',
    padding: 8,
    borderRadius: 4,
  },
  toggleContainer: {
    flexDirection: 'row',
    borderWidth: 2,
    borderColor: '#000',
    backgroundColor: '#fff',
    marginVertical: 4,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  toggleButtonActive: {
    backgroundColor: '#3a0e00bb',
  },
  toggleText: {
    fontSize: 16,
    fontWeight: 'bold',
    fontFamily: 'common font',
    color: '#000',
  },
  toggleTextActive: {
    color: '#fff',
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  dayButton: {
    flex: 1,
    marginHorizontal: 2,
    borderWidth: 1.5,
    borderColor: '#3a0e00',
    backgroundColor: '#fff',
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 4,
  },
  dayButtonActive: {
    backgroundColor: '#3a0e00bb',
  },
  dayButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#000',
  },
  dayButtonTextActive: {
    color: '#fff',
  },
  dropdownPickerStyle: {
    borderWidth: 2,
    borderColor: '#313131',
    borderRadius: 4,
    backgroundColor: '#fff',
    height: 48,
  },
  dropdownPickerText: {
    fontSize: 20,
    fontFamily: 'common font',
    color: '#000',
  },
  dropdownContainerStyle: {
    borderWidth: 2,
    borderColor: '#313131',
    backgroundColor: '#fff',
    borderRadius: 4,
  },
  membersContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    borderWidth: 1,
    borderColor: '#3a0e00',
    padding: 10,
    borderRadius: 4,
    marginTop: 4,
    maxHeight: 150,
  },
  memberCheckboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
  },
  memberLoginText: {
    fontSize: 20,
    fontWeight: 'bold',
    fontFamily: 'common font',
    color: '#000',
  },
  memberRoleText: {
    fontSize: 16,
    color: '#555',
    marginLeft: 6,
  },
  errorText: {
    fontSize: 18,
    color: 'red',
    marginTop: 8,
    textAlign: 'center',
    fontFamily: 'common font',
  },
  modalActionButton: {
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 4,
    marginTop: 14,
  },
  modalActionText: {
    fontSize: 22,
    color: '#fff',
    fontWeight: 'bold',
    fontFamily: 'common font',
  },
});
