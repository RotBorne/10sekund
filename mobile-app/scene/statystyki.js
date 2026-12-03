import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Platform } from 'react-native';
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

export default function Statystyki({ navigation, route }) {
  const currentUser = route?.params?.user || getSessionUser();
  const kodRodziny = currentUser?.kod_rodziny;

  const [ifopen, setifopen] = useState(false);
  const [poczatekTygodnia, setPoczatekTygodnia] = useState(pobierzPoczatekTygodnia(new Date()));
  const [statystyki, setStatystyki] = useState([]);
  const [lacznieWykonane, setLacznieWykonane] = useState(0);
  const [komunikat, setKomunikat] = useState('');

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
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

  const pobierzStatystyki = async () => {
    if (!kodRodziny) {
      setKomunikat('Brak przypisanego kodu rodziny.');
      setStatystyki([]);
      return;
    }

    const startIso = formatujDateDoBazy(poczatekTygodnia);
    const endIso = formatujDateDoBazy(koniecTygodnia);

    try {
      setKomunikat('');
      const response = await fetch(
        `${API_URL}/api/statystyki/${encodeURIComponent(kodRodziny)}?start=${startIso}&end=${endIso}`
      );
      const data = await response.json();

      if (response.ok && Array.isArray(data.uzytkownicy)) {
        setStatystyki(data.uzytkownicy);
        setLacznieWykonane(data.lacznie_wykonane || 0);
      } else {
        setKomunikat(data.error || 'Błąd pobierania statystyk.');
      }
    } catch (err) {
      console.error('Błąd połączenia przy statystykach:', err);
      setKomunikat('Błąd połączenia z serwerem!');
    }
  };

  useEffect(() => {
    pobierzStatystyki();
  }, [kodRodziny, poczatekTygodnia]);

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
          <Text style={styles.blackHeaderText}>Statystyki</Text>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 5 }}>
            <TouchableOpacity onPress={poprzedniTydzien} style={{ paddingHorizontal: 15 }}>
              <Text style={styles.normalText}>◀</Text>
            </TouchableOpacity>
            <Text style={styles.blackHeaderText}>{zakresEtykieta}</Text>
            <TouchableOpacity onPress={nastepnyTydzien} style={{ paddingHorizontal: 15 }}>
              <Text style={styles.normalText}>▶</Text>
            </TouchableOpacity>
          </View>

          {komunikat !== '' ? (
            <Text style={[styles.normalText, { color: 'red', textAlign: 'center', paddingHorizontal: 15 }]}>
              {komunikat}
            </Text>
          ) : statystyki.length === 0 ? (
            <Text style={[styles.normalText, { textAlign: 'center', paddingHorizontal: 15 }]}>
              Brak użytkowników w tej rodzinie.
            </Text>
          ) : (
            statystyki.map((osoba) => (
              <View
                key={`${osoba.id_uzytkownika}-${osoba.login}`}
                style={{
                  width: '90%',
                  backgroundColor: 'rgba(255,255,255,0.85)',
                  borderWidth: 1,
                  borderColor: '#313131',
                  marginVertical: 6,
                  padding: 12,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={[styles.normalText, { marginTop: 0, fontWeight: 'bold' }]}>
                    @{osoba.login}
                  </Text>
                  <Text style={[styles.normalText, { marginTop: 0, fontWeight: 'bold' }]}>
                    {osoba.procent_z_rodziny}%
                  </Text>
                </View>

                <Text style={[styles.normalText, { marginTop: 6, fontSize: 22, color: '#444' }]}>
                  Wykonane w tygodniu: {osoba.wykonane_zadania} / {osoba.wszystkie_zadania} (swoich: {osoba.procent_swoich}%)
                </Text>
              </View>
            ))
          )}

          {komunikat === '' && statystyki.length > 0 && (
            <Text style={[styles.normalText, { fontSize: 24, marginBottom: 20 }]}>
              Razem wykonano w tygodniu: {lacznieWykonane}
            </Text>
          )}
        </View>
      </View>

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
});