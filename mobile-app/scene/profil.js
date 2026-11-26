import { StatusBar } from 'expo-status-bar';
import { 
  StyleSheet, 
  Text, 
  View, 
  ImageBackground, 
  TouchableOpacity, 
  TextInput, 
  ScrollView, 
  Platform,
  Modal
} from 'react-native';
import { useFonts } from 'expo-font';
import { useContext, useState, useEffect } from 'react';

import Sidebar from "../scene/sidebar";
import { ValueContext } from '../context/typ';
import { getSessionUser } from './session';

const API_URL = Platform.OS === 'web' 
  ? 'http://localhost:5000' 
  : 'http://10.0.2.2:5000';

// Funkcje do obsługi dat (DD_MM_YYYY do fronta i YYYY-MM-DD do bazy)
const formatujDateNaPL = (d) => {
  const dzien = String(d.getDate()).padStart(2, '0');
  const miesiac = String(d.getMonth() + 1).padStart(2, '0');
  const rok = d.getFullYear();
  return `${dzien}.${miesiac}.${rok}`;
};

const formatujDateDoBazy = (d) => {
  const rok = d.getFullYear();
  const miesiac = String(d.getMonth() + 1).padStart(2, '0');
  const dzien = String(d.getDate()).padStart(2, '0');
  return `${rok}-${miesiac}-${dzien}`;
};

const pobierzPoczatekTygodnia = (data) => {
  const d = new Date(data);
  const dzienTygodnia = d.getDay();
  const roznica = d.getDate() - dzienTygodnia + (dzienTygodnia === 0 ? -6 : 1);
  return new Date(d.setDate(roznica));
};

export default function Profil({ navigation, route }) {
  const context = useContext(ValueContext);
  const valueTyp = context ? context.valueTyp : 'Brak danych';
  const valueRola_R = context ? context.valueRola_R : 'Brak danych';
  
  const [ifopen, setifopen] = useState(false);
  
  const [nazwaZadania, setNazwaZadania] = useState('');
  const [dataZadania, setDataZadania] = useState('');
  
  const [zadania, setZadania] = useState([]);
  const [komunikat, setKomunikat] = useState('');
  const [poczatekTygodnia, setPoczatekTygodnia] = useState(pobierzPoczatekTygodnia(new Date()));
  const [pokazFormularz, setPokazFormularz] = useState(false);
  const [wybraneZadanie, setWybraneZadanie] = useState(null);

  const currentUser = route?.params?.user || getSessionUser();
  const idUzytkownika = currentUser?.id_uzytkownika || route?.params?.id_uzytkownika || 1;

  // Generowanie 7 dni tygodnia na podstawie stanu poczatekTygodnia
  const dniTygodniaNazwy = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];
  const dniTygodnia = dniTygodniaNazwy.map((nazwa, index) => {
    const d = new Date(poczatekTygodnia);
    d.setDate(d.getDate() + index);
    return {
      nazwa,
      isoDate: formatujDateDoBazy(d),   // do dopasowania z bazą (YYYY-MM-DD)
      displayDate: formatujDateNaPL(d), // do ładnego wyświetlenia (DD-MM-YYYY)
    };
  });

  // Etykieta zakresu dat na samej górze (np. 01.06 - 07.06)
  const koniecTygodnia = new Date(poczatekTygodnia);
  koniecTygodnia.setDate(koniecTygodnia.getDate() + 6);
  const zakresEtykieta = `${formatujDateNaPL(poczatekTygodnia).slice(0, 5)} - ${formatujDateNaPL(koniecTygodnia).slice(0, 5)}`;

  // Nawigacja strzałkami tygodnia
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

  // Funkcja pobierająca zadania z backendu
  const pobierzZadania = async () => {
    try {
      const response = await fetch(`${API_URL}/api/zadania/${idUzytkownika}`);
      const data = await response.json();
      if (response.ok && Array.isArray(data)) {
        setZadania(data);
      }
    } catch (err) {
      console.error('Błąd pobierania zadań:', err);
    }
  };

  // useEffect uruchamia się raz po wejściu na ekran – pobiera zadania
  useEffect(() => {
    pobierzZadania();
  }, [idUzytkownika]);

  // Funkcja dodająca zadanie (domyślnie czy_w_kalendarzu: false, bez wyboru w formularzu)
  const dodajZadanie = async () => {
    if (!nazwaZadania.trim()) {
      setKomunikat('Wpisz nazwę zadania!');
      return;
    }

    let dataDoBazy = null;
    const wpisanaData = dataZadania.trim();
    if (wpisanaData) {
      const separator = wpisanaData.includes('.') ? '.' : '-';
      const czesci = wpisanaData.split(separator);
      if (czesci.length === 3) {
        if (czesci[0].length <= 2 && czesci[2].length === 4) {
          dataDoBazy = `${czesci[2]}-${czesci[1].padStart(2, '0')}-${czesci[0].padStart(2, '0')}`;
        } else if (czesci[0].length === 4) {
          dataDoBazy = `${czesci[0]}-${czesci[1].padStart(2, '0')}-${czesci[2].padStart(2, '0')}`;
        }
      } else {
        dataDoBazy = wpisanaData;
      }
    }

    try {
      const response = await fetch(`${API_URL}/api/zadania`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nazwa_zadania: nazwaZadania.trim(),
          data_zadania: dataDoBazy,
          czy_w_kalendarzu: false,
          id_uzytkownika: idUzytkownika,
        }),
      });

      if (response.ok) {
        setNazwaZadania('');
        setDataZadania('');
        setKomunikat('');
        setPokazFormularz(false);
        pobierzZadania();
      } else {
        setKomunikat('Błąd podczas dodawania zadania');
      }
    } catch (err) {
      console.error('Błąd sieci:', err);
      setKomunikat('Błąd połączenia z serwerem!');
    }
  };

  // Aktualizacja statusu zadania (pola: czy_wykonane i/lub czy_w_kalendarzu)
  const aktualizujZadanie = async (idZadania, pola) => {
    try {
      const response = await fetch(`${API_URL}/api/zadania/${idZadania}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pola),
      });

      if (response.ok) {
        setZadania((prev) =>
          prev.map((z) => (z.id_zadania === idZadania ? { ...z, ...pola } : z))
        );
        if (wybraneZadanie && wybraneZadanie.id_zadania === idZadania) {
          setWybraneZadanie((prev) => ({ ...prev, ...pola }));
        }
      }
    } catch (err) {
      console.error('Błąd aktualizacji zadania:', err);
    }
  };

  // Zmiana statusu wykonania jednym kliknięciem (np. z kwadracika)
  const zmienStatusZadania = async (idZadania, aktualnyStatus) => {
    await aktualizujZadanie(idZadania, { czy_wykonane: !aktualnyStatus });
  };

  // Usuwanie zadania
  const usunZadanie = async (idZadania) => {
    const id = idZadania || wybraneZadanie?.id_zadania || wybraneZadanie?.id;
    if (!id) {
      console.warn('Brak id zadania do usunięcia:', wybraneZadanie);
      return;
    }

    try {
      let response = await fetch(`${API_URL}/api/zadania/${id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
      });

      // Jeśli serwer nie obsługuje jeszcze DELETE (np. brak restartu procesu), próbujemy przez POST
      if (!response.ok) {
        response = await fetch(`${API_URL}/api/zadania/${id}/delete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (response.ok) {
        setZadania((prev) => prev.filter((z) => Number(z.id_zadania) !== Number(id)));
        setWybraneZadanie(null);
        pobierzZadania();
      } else {
        const errJson = await response.json().catch(() => ({}));
        console.error('Błąd usuwania zadania:', errJson);
        alert(errJson.error || 'Błąd podczas usuwania zadania. Zrestartuj serwer Node.js!');
      }
    } catch (err) {
      console.error('Błąd usuwania zadania:', err);
      alert('Błąd połączenia z serwerem podczas usuwania zadania! Upewnij się, że serwer Node.js jest uruchomiony i zrestartowany.');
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
          <TouchableOpacity style={styles.menuButton} onPress={() => setifopen(true)}>
            <Text style={styles.normalText}>=</Text>
          </TouchableOpacity>
          <Text style={styles.whiteHeaderText}> Co Kto?</Text>
        </View> 

        <View style={styles.body}>
          <Text style={styles.blackHeaderText}>Profil</Text>

          {/* NAGŁÓWEK ORAZ PRZYCISK DODAJ ZADANIE PO PRAWEJ */}
          <View style={{ width: '90%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 10 }}>
            <Text style={[styles.blackHeaderText, { textAlign: 'left', width: 'auto', marginBottom: 0 }]}>Twoja lista:</Text>
            <TouchableOpacity 
              style={[styles.menuButton, { width: 'auto', paddingHorizontal: 15, height: 40, justifyContent: 'center' }]} 
              onPress={() => setPokazFormularz(true)}
            >
              <Text style={[styles.normalText, { color: 'white', marginTop: 0, fontSize: 24 }]}>
                Dodaj zadanie
              </Text>
            </TouchableOpacity>
          </View>

          {/* PASEK PRZEŁĄCZANIA TYGODNIA ZE STRZAŁKAMI */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 5 }}>
            <TouchableOpacity onPress={poprzedniTydzien} style={{ paddingHorizontal: 15 }}>
              <Text style={styles.normalText}>◀</Text>
            </TouchableOpacity>
            <Text style={styles.blackHeaderText}>{zakresEtykieta}</Text>
            <TouchableOpacity onPress={nastepnyTydzien} style={{ paddingHorizontal: 15 }}>
              <Text style={styles.normalText}>▶</Text>
            </TouchableOpacity>
          </View>

          {komunikat !== '' && <Text style={styles.normalText}>{komunikat}</Text>}

          {/* DNI TYGODNIA JAKO OSOBNE BLOKI Z ZADANIAMI */}
          {dniTygodnia.map((dzien) => {
            const zadaniaDlaDnia = zadania.filter((z) => {
              if (!z.data_zadania) return false;
              return z.data_zadania.substring(0, 10) === dzien.isoDate;
            });

            return (
              <View key={dzien.isoDate} style={{ width: '90%', backgroundColor: 'rgba(255,255,255,0.85)', borderWidth: 1, borderColor: '#313131', marginVertical: 6, padding: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#ccc', paddingBottom: 2, marginBottom: 5 }}>
                  <Text style={[styles.normalText, { marginTop: 0, fontWeight: 'bold' }]}>{dzien.nazwa}</Text>
                  <Text style={[styles.normalText, { marginTop: 0, fontSize: 24 }]}>{dzien.displayDate}</Text>
                </View>

                {zadaniaDlaDnia.length === 0 ? (
                  <Text style={[styles.normalText, { marginTop: 5, fontSize: 24, color: '#666' }]}>Brak zadań</Text>
                ) : (
                  zadaniaDlaDnia.map((zadanie) => (
                    <View 
                      key={zadanie.id_zadania} 
                      style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 4 }}
                    >
                      {/* Kliknięcie w mały kwadracik bezpośrednio zaznacza / odznacza zadanie */}
                      <TouchableOpacity 
                        onPress={() => zmienStatusZadania(zadanie.id_zadania, zadanie.czy_wykonane)}
                        style={{ paddingRight: 10, paddingVertical: 4 }}
                      >
                        <Text style={{ fontSize: 28, color: zadanie.czy_wykonane ? '#025e07' : '#000' }}>
                          {zadanie.czy_wykonane ? '☑' : '☐'}
                        </Text>
                      </TouchableOpacity>

                      {/* Kliknięcie w treść zadania otwiera wyskakujące okienko */}
                      <TouchableOpacity 
                        onPress={() => setWybraneZadanie(zadanie)}
                        style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                      >
                        <Text 
                          style={[
                            styles.normalText, 
                            { marginTop: 0, flex: 1 }, 
                            zadanie.czy_wykonane && { textDecorationLine: 'line-through', color: '#777' }
                          ]}
                        >
                          {zadanie.nazwa_zadania}
                        </Text>

                        {zadanie.czy_w_kalendarzu && (
                          <Text style={{ fontSize: 22, marginLeft: 10 }}>🗒</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </View>
            );
          })}
        </View> 
      </View> 

      {/* WYSKAKUJĄCE OKIENKO: DODAJ ZADANIE (NAD WSZYSTKIM) */}
      <Modal
        visible={pokazFormularz}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setPokazFormularz(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={[styles.blackHeaderText, { fontSize: 32, marginBottom: 15 }]}>
              Dodaj zadanie
            </Text>
            <TextInput
              style={[styles.inputText, { width: '100%', marginVertical: 8 }]}
              placeholder="podaj nazwę zadania"
              placeholderTextColor="#666"
              value={nazwaZadania}
              onChangeText={(val) => setNazwaZadania(val)}
            />
            <TextInput
              style={[styles.inputText, { width: '100%', marginVertical: 8 }]}
              placeholder="podaj datę (DD-MM-YYYY)"
              placeholderTextColor="#666"
              value={dataZadania}
              onChangeText={(val) => setDataZadania(val)}
            />

            <TouchableOpacity 
              onPress={dodajZadanie} 
              style={[styles.button2, { width: '100%', marginHorizontal: 0, marginTop: 15, marginBottom: 10 }]}
            >
              <Text style={[styles.normalText, { color: 'white', textAlign: 'center', marginTop: 0, fontSize: 24 }]}>
                Zapisz Zadanie
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              onPress={() => setPokazFormularz(false)} 
              style={styles.closeButton}
            >
              <Text style={[styles.normalText, { color: 'white', marginTop: 0, fontSize: 20 }]}>
                Anuluj
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* WYSKAKUJĄCE OKIENKO: ZADANIE (STATUS, WSPÓLNY KALENDARZ, USUŃ - ZGODNIE ZE SZKICEM) */}
      <Modal
        visible={wybraneZadanie !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setWybraneZadanie(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={[styles.blackHeaderText, { fontSize: 28, marginBottom: 20, textAlign: 'center' }]}>
              {wybraneZadanie?.nazwa_zadania}
            </Text>

            {/* RZĄD 1: STATUS  [ WYKONANE | NIE WYKONANE ] */}
            <View style={styles.rowModal}>
              <Text style={styles.labelModal}>STATUS</Text>
              <View style={styles.toggleContainer}>
                <TouchableOpacity
                  style={[
                    styles.toggleButton,
                    wybraneZadanie?.czy_wykonane && styles.toggleButtonActive,
                  ]}
                  onPress={() => wybraneZadanie && aktualizujZadanie(wybraneZadanie.id_zadania, { czy_wykonane: true })}
                >
                  <Text
                    style={[
                      styles.toggleText,
                      wybraneZadanie?.czy_wykonane && styles.toggleTextActive,
                    ]}
                  >
                    WYKONANE
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.toggleButton,
                    { borderLeftWidth: 2, borderColor: '#3a0e00' },
                    !wybraneZadanie?.czy_wykonane && styles.toggleButtonActive,
                  ]}
                  onPress={() => wybraneZadanie && aktualizujZadanie(wybraneZadanie.id_zadania, { czy_wykonane: false })}
                >
                  <Text
                    style={[
                      styles.toggleText,
                      !wybraneZadanie?.czy_wykonane && styles.toggleTextActive,
                    ]}
                  >
                    NIE WYKONANE
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* RZĄD 2: WSPÓLNY KALENDARZ  [ POKAŻ | UKRYJ ] — ukryty dla obowiązków rotacyjnych */}
            {wybraneZadanie?.czas_powtarzania !== 'rotacyjne' && (
            <View style={styles.rowModal}>
              <Text style={styles.labelModal}>WSPÓLNY KALENDARZ</Text>
              <View style={styles.toggleContainer}>
                <TouchableOpacity
                  style={[
                    styles.toggleButton,
                    wybraneZadanie?.czy_w_kalendarzu && styles.toggleButtonActive,
                  ]}
                  onPress={() => wybraneZadanie && aktualizujZadanie(wybraneZadanie.id_zadania, { czy_w_kalendarzu: true })}
                >
                  <Text
                    style={[
                      styles.toggleText,
                      wybraneZadanie?.czy_w_kalendarzu && styles.toggleTextActive,
                    ]}
                  >
                    POKAŻ
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.toggleButton,
                    { borderLeftWidth: 2, borderColor: '#3a0e00' },
                    !wybraneZadanie?.czy_w_kalendarzu && styles.toggleButtonActive,
                  ]}
                  onPress={() => wybraneZadanie && aktualizujZadanie(wybraneZadanie.id_zadania, { czy_w_kalendarzu: false })}
                >
                  <Text
                    style={[
                      styles.toggleText,
                      !wybraneZadanie?.czy_w_kalendarzu && styles.toggleTextActive,
                    ]}
                  >
                    UKRYJ
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
            )}

            {/* RZĄD 3: USUŃ — ukryty dla obowiązków rotacyjnych */}
            {wybraneZadanie?.czas_powtarzania !== 'rotacyjne' && (
            <View style={[styles.rowModal, { marginTop: 15 }]}>
              <TouchableOpacity
                style={styles.deleteButton}
                activeOpacity={0.7}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                onPress={() => {
                  const id = wybraneZadanie?.id_zadania || wybraneZadanie?.id;
                  if (id) {
                    usunZadanie(id);
                  }
                }}
              >
                <Text style={styles.deleteButtonText}>
                  USUŃ
                </Text>
              </TouchableOpacity>
            </View>
            )}

            {/* PRZYCISK ZAMKNIJ */}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setWybraneZadanie(null)}
            >
              <Text style={[styles.normalText, { color: 'white', marginTop: 0, fontSize: 20 }]}>
                Zamknij
              </Text>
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
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
    width: '60%',
    backgroundColor: '#3a0e00bb',
    alignItems: 'center',
    justifyContent: 'center',
    margin: 30,
    shadowColor: 'black',
    shadowOffset: { width: 2, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  inputText: {
    borderWidth: 2,
    borderColor: '#313131',
    fontSize: 26,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
    padding: 8,
    margin: 5,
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
  // Style dla wyskakujących okienek (modali)
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 15,
  },
  modalBox: {
    width: '95%',
    maxWidth: 520,
    backgroundColor: '#f1d1b7',
    borderWidth: 3,
    borderColor: '#000',
    padding: 20,
    shadowColor: 'black',
    shadowOffset: { width: 3, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 10,
  },
  rowModal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 10,
    flexWrap: 'wrap',
  },
  labelModal: {
    fontSize: 22,
    fontWeight: 'bold',
    fontFamily: 'common font',
    color: 'black',
    marginRight: 10,
  },
  toggleContainer: {
    flexDirection: 'row',
    borderWidth: 2,
    borderColor: '#000',
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  toggleButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleButtonActive: {
    backgroundColor: '#3a0e00bb',
  },
  toggleText: {
    fontSize: 18,
    fontWeight: 'bold',
    fontFamily: 'common font',
    color: '#000',
  },
  toggleTextActive: {
    color: '#fff',
  },
  deleteButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: '#8B0000',
    backgroundColor: '#ffdddd',
  },
  deleteButtonText: {
    fontSize: 22,
    fontWeight: 'bold',
    fontFamily: 'common font',
    color: '#8B0000',
  },
  closeButton: {
    backgroundColor: '#4e1f08de',
    paddingVertical: 8,
    paddingHorizontal: 20,
    alignItems: 'center',
    marginTop: 15,
    width: '100%',
  },
});
