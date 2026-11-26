import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Platform, Modal } from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useEffect } from 'react';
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

export default function Kalendarz({ navigation, route }) {
    //pobranie uzytkowanika i id
  const currentUser = route?.params?.user || getSessionUser();
  const idRodziny = currentUser?.id_rodziny;

  const [ifopen, setifopen] = useState(false);
  const [zadaniaKalendarza, setZadaniaKalendarza] = useState([]);
  const [poczatekTygodnia, setPoczatekTygodnia] = useState(pobierzPoczatekTygodnia(new Date()));
  const [wybraneZadanieKal, setWybraneZadanieKal] = useState(null);

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  const pobierzZadaniaKalendarza = async () => {
       if (!idRodziny) {
      console.log('Brak id_rodziny zalogowanego użytkownika');
      return;
    }
    try {
      const response = await fetch(`${API_URL}/api/zadania-kalendarz/${idRodziny}`);
      const data = await response.json();
      if (response.ok && Array.isArray(data)) {
        setZadaniaKalendarza(data);
      } else {
        console.error("Błąd z serwera:", data.error);
      }
    } catch (error) {
      console.error("Błąd podczas pobierania zadań kalendarza:", error);
    }
  };

  useEffect(() => {
    pobierzZadaniaKalendarza();
  }, [idRodziny]);

  // Zmiana statusu wykonania zadania w kalendarzu
  const zmienStatusZadaniaKal = async (idZadania, aktualnyStatus) => {
    try {
      await fetch(`${API_URL}/api/zadania/${idZadania}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ czy_wykonane: !aktualnyStatus }),
      });
      setZadaniaKalendarza((prev) =>
        prev.map((z) =>
          Number(z.id_zadania) === Number(idZadania)
            ? { ...z, czy_wykonane: !aktualnyStatus }
            : z
        )
      );
      // Synchronizuj wybraneZadanieKal jeśli otwarte
      setWybraneZadanieKal((prev) =>
        prev && Number(prev.id_zadania) === Number(idZadania)
          ? { ...prev, czy_wykonane: !aktualnyStatus }
          : prev
      );
    } catch (err) {
      console.error('Błąd zmiany statusu zadania:', err);
    }
  };

  const dniTygodniaNazwy = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];
  const dniTygodnia = dniTygodniaNazwy.map((nazwa, index) => {
    const d = new Date(poczatekTygodnia);
    d.setDate(d.getDate() + index);
    return {
      nazwa,
      isoDate: formatujDateDoBazy(d),
      displayDate: formatujDateNaPL(d),
    };
  });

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
            <Text style={styles.blackHeaderText}>Kalendarz</Text>

            {/* PASEK PRZEŁĄCZANIA TYGODNIA */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 5 }}>
              <TouchableOpacity onPress={poprzedniTydzien} style={{ paddingHorizontal: 15 }}>
                <Text style={styles.normalText}>◀</Text>
              </TouchableOpacity>
              <Text style={styles.blackHeaderText}>{zakresEtykieta}</Text>
              <TouchableOpacity onPress={nastepnyTydzien} style={{ paddingHorizontal: 15 }}>
                <Text style={styles.normalText}>▶</Text>
              </TouchableOpacity>
            </View>

            {/* WYŚWIETLANIE DNI TYGODNIA I ZADAŃ */}
            {dniTygodnia.map((dzien) => {
              const zadaniaDlaDnia = zadaniaKalendarza.filter((z) => {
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
                      <View key={zadanie.id_zadania} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 5 }}>
                        
                        {/* Lewa strona: Status + Nazwa */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 10 }}>
                          {/* Kwadracik — jednym kliknięciem zmienia status */}
                          <TouchableOpacity
                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                            onPress={() => zmienStatusZadaniaKal(zadanie.id_zadania, zadanie.czy_wykonane)}
                          >
                            <Text style={{ fontSize: 22, marginRight: 8 }}>
                              {zadanie.czy_wykonane ? '☑' : '☐'}
                            </Text>
                          </TouchableOpacity>
                          {/* Tekst zadania — otwiera modal z opcjami */}
                          <TouchableOpacity
                            style={{ flex: 1 }}
                            onPress={() => setWybraneZadanieKal(zadanie)}
                          >
                            <Text style={[styles.normalText, { marginTop: 0, fontSize: 25, flex: 1, textDecorationLine: zadanie.czy_wykonane ? 'line-through' : 'none', color: zadanie.czy_wykonane ? '#888' : 'black' }]}>
                              {zadanie.nazwa_zadania}
                            </Text>
                          </TouchableOpacity>
                        </View>

                        {/* Prawa strona: Login */}
                        <Text style={[styles.normalText, { marginTop: 0, fontSize: 20, textAlign: 'right' }]}>
                          @{zadanie.login || 'użytkownik'}
                        </Text>

                      </View>
                    ))
                  )}
                </View>
              );
            })} 
    </View>  
    </View> 
      {ifopen ? <Sidebar navigation={navigation} onClose={() => setifopen(false)}/>:null}

      {/* MODAL AKCJI NA ZADANIU W KALENDARZU */}
      <Modal
        visible={wybraneZadanieKal !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setWybraneZadanieKal(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={[styles.blackHeaderText, { fontSize: 26, marginBottom: 18, textAlign: 'center' }]}>
              {wybraneZadanieKal?.nazwa_zadania}
            </Text>

            {/* STATUS: WYKONANE / NIE WYKONANE */}
            <View style={styles.rowModal}>
              <Text style={styles.labelModal}>STATUS</Text>
              <View style={styles.toggleContainer}>
                <TouchableOpacity
                  style={[styles.toggleButton, wybraneZadanieKal?.czy_wykonane && styles.toggleButtonActive]}
                  onPress={() => wybraneZadanieKal && zmienStatusZadaniaKal(wybraneZadanieKal.id_zadania, true)}
                >
                  <Text style={[styles.toggleText, wybraneZadanieKal?.czy_wykonane && styles.toggleTextActive]}>
                    WYKONANE
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.toggleButton, { borderLeftWidth: 2, borderColor: '#3a0e00' }, !wybraneZadanieKal?.czy_wykonane && styles.toggleButtonActive]}
                  onPress={() => wybraneZadanieKal && zmienStatusZadaniaKal(wybraneZadanieKal.id_zadania, false)}
                >
                  <Text style={[styles.toggleText, !wybraneZadanieKal?.czy_wykonane && styles.toggleTextActive]}>
                    NIE WYKONANE
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* ZAMKNIJ */}
            <TouchableOpacity
              style={[styles.menuButton, { width: '100%', marginTop: 18, height: 44, justifyContent: 'center' }]}
              onPress={() => setWybraneZadanieKal(null)}
            >
              <Text style={[styles.normalText, { color: 'white', marginTop: 0, fontSize: 22, textAlign: 'center' }]}>Zamknij</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <StatusBar style="auto" />     
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    minHeight:800,
  },
  header:{
    width: '100%',
    backgroundColor: '#4e1f08de',
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'flex-start', 
    paddingTop: 30,
  },
  normalText:{    
    fontSize: 30,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'left',
    marginTop: 20,
  },
  body:{
    flex: 1,
    backgroundColor: '#f1d1b7',
    alignItems: 'center',
    justifyContent: 'flex-start',
    minHeight: 500,
  },
  whiteHeaderText:{
    flex: 1,
    fontWeight: 'bold',
    fontSize: 40,
    paddingBottom: 10,
    color: 'white',
    fontFamily: 'common font',
    textAlign: 'center',
  },
  blackHeaderText:{
    width: '100%',
    fontWeight: 'bold',
    fontSize: 40,
    marginBottom: 10,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
  },
  menuButton:{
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBox: {
    backgroundColor: '#f1d1b7',
    borderRadius: 10,
    padding: 24,
    width: '85%',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  rowModal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 8,
  },
  labelModal: {
    fontSize: 22,
    fontFamily: 'common font',
    color: 'black',
    fontWeight: 'bold',
    flex: 1,
  },
  toggleContainer: {
    flexDirection: 'row',
    borderWidth: 2,
    borderColor: '#3a0e00',
    borderRadius: 6,
    overflow: 'hidden',
  },
  toggleButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: '#f1d1b7',
  },
  toggleButtonActive: {
    backgroundColor: '#3a0e00bb',
  },
  toggleText: {
    fontSize: 18,
    fontFamily: 'common font',
    color: '#3a0e00',
  },
  toggleTextActive: {
    color: 'white',
    fontWeight: 'bold',
  },
});