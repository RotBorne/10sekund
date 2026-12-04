import { StatusBar } from 'expo-status-bar';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
  Modal,
} from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useEffect, useMemo } from 'react';
import Checkbox from 'expo-checkbox';
import DropDownPicker from 'react-native-dropdown-picker';

import TopNav from './topnav';
import { getSessionUser, setSessionUser } from './session';
import { zbudujMapeKolorowObowiazkow, pobierzKolorAwatara, PALETA_KOLOROW } from './kolory';

const API_URL = Platform.OS === 'web'
  ? 'http://localhost:5000'
  : 'http://10.0.2.2:5000';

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

const pobierzJutroPL = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return formatujDatePL(d);
};

const parsujDatePL = (str) => {
  if (!str || !String(str).trim()) return null;
  const wpisana = String(str).trim();
  const sep = wpisana.includes('.') ? '.' : '-';
  const parts = wpisana.split(sep);
  if (parts.length !== 3) return null;
  let d = null;
  if (parts[0].length <= 2 && parts[2].length === 4) {
    d = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
  } else if (parts[0].length === 4) {
    d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  }
  if (!d || isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
};

export default function Zadania({ navigation, route }) {
  const sessionUser = getSessionUser() || route?.params?.user;
  const userLogin = sessionUser?.login || route?.params?.login || '';
  const [idRodziny, setIdRodziny] = useState(sessionUser?.id_rodziny || null);
  const [idUzytkownika, setIdUzytkownika] = useState(sessionUser?.id_uzytkownika || null);
  const [typMieszkanca, setTypMieszkanca] = useState(sessionUser?.typ_mieszkanca || 'czlonek');

  const isAdmin = typMieszkanca === 'admin';

  const [nazwaRodziny, setNazwaRodziny] = useState('TWOJA RODZINA');
  const [czlonkowie, setCzlonkowie] = useState([]);
  const [obowiazki, setObowiazki] = useState([]);
  const [komunikat, setKomunikat] = useState('');
  const [rozwinietyId, setRozwinietyId] = useState(null);

  // Stan modala dodawania / edycji obowiązku
  const [pokazModal, setPokazModal] = useState(false);
  const [edytowanyObowiazek, setEdytowanyObowiazek] = useState(null);
  const [nazwaNowegoZadania, setNazwaNowegoZadania] = useState('');
  const [typPowtarzania, setTypPowtarzania] = useState('dni_tygodnia');
  const [wybraneDni, setWybraneDni] = useState(['PON']);

  const [liczbaWpisana, setLiczbaWpisana] = useState('1');
  const [openJednostka, setOpenJednostka] = useState(false);
  const [jednostka, setJednostka] = useState('tygodnie');
  const [itemJednostki, setItemJednostki] = useState([
    { label: 'dni', value: 'dni' },
    { label: 'tygodnie', value: 'tygodnie' },
    { label: 'miesiące', value: 'miesiace' },
  ]);
  const [dataRozpoczecia, setDataRozpoczecia] = useState(pobierzJutroPL());
  const [wybraniUczestnicy, setWybraniUczestnicy] = useState([]);

  // Modal potwierdzenia usunięcia
  const [obowiazekDoUsuniecia, setObowiazekDoUsuniecia] = useState(null);

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  const { mapaPoId } = useMemo(() => zbudujMapeKolorowObowiazkow(obowiazki), [obowiazki]);

  const zaladujDane = async () => {
    const activeSession = getSessionUser() || route?.params?.user;
    let resolvedIdRodziny = activeSession?.id_rodziny || idRodziny;
    let resolvedIdUzytkownika = activeSession?.id_uzytkownika || idUzytkownika;
    const loginDoZapytania = activeSession?.login || userLogin;

    if (loginDoZapytania) {
      try {
        const resUser = await fetch(`${API_URL}/api/uzytkownik-pelne-dane/${loginDoZapytania}`);
        if (resUser.ok) {
          const userData = await resUser.json();
          if (userData.id_rodziny) {
            resolvedIdRodziny = userData.id_rodziny;
            setIdRodziny(userData.id_rodziny);
          }
          if (userData.id_uzytkownika) {
            resolvedIdUzytkownika = userData.id_uzytkownika;
            setIdUzytkownika(userData.id_uzytkownika);
          }
          if (userData.typ_mieszkanca) {
            setTypMieszkanca(userData.typ_mieszkanca);
          }
          if (userData.nazwa_rodziny) {
            setNazwaRodziny(userData.nazwa_rodziny);
          }
          setSessionUser({ ...(activeSession || {}), ...userData });
        }
      } catch (errUser) {
        console.error('Błąd dociągania danych użytkownika:', errUser);
      }
    }

    if (!resolvedIdRodziny) return;

    try {
      const [resRodzina, resCzlonkowie, resObowiazki] = await Promise.all([
        fetch(`${API_URL}/api/rodzina-info/${resolvedIdRodziny}`),
        fetch(`${API_URL}/api/rodzina/${resolvedIdRodziny}/czlonkowie`),
        fetch(`${API_URL}/api/obowiazki/${resolvedIdRodziny}`),
      ]);

      if (resRodzina.ok) {
        const dataR = await resRodzina.json();
        setNazwaRodziny(dataR.nazwa_rodziny || `DOM NR ${resolvedIdRodziny}`);
      }
      if (resCzlonkowie.ok) {
        const dataC = await resCzlonkowie.json();
        setCzlonkowie(dataC);
      }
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
    const unsubscribe = navigation?.addListener?.('focus', () => {
      zaladujDane();
    });
    return unsubscribe;
  }, [idRodziny, userLogin, navigation]);

  const toggleDzien = (skrot) => {
    if (wybraneDni.includes(skrot)) {
      if (wybraneDni.length > 1) {
        setWybraneDni(wybraneDni.filter((d) => d !== skrot));
      }
    } else {
      setWybraneDni([...wybraneDni, skrot]);
    }
  };

  const toggleUczestnik = (idUzyt) => {
    if (wybraniUczestnicy.includes(idUzyt)) {
      setWybraniUczestnicy(wybraniUczestnicy.filter((id) => id !== idUzyt));
    } else {
      setWybraniUczestnicy([...wybraniUczestnicy, idUzyt]);
    }
  };

  const otworzModalDodawania = () => {
    if (!isAdmin) return;
    setEdytowanyObowiazek(null);
    setNazwaNowegoZadania('');
    setTypPowtarzania('dni_tygodnia');
    setWybraneDni(['PON']);
    setLiczbaWpisana('1');
    setJednostka('tygodnie');
    setDataRozpoczecia(pobierzJutroPL());
    setWybraniUczestnicy(czlonkowie.map((c) => c.id_uzytkownika));
    setKomunikat('');
    setPokazModal(true);
  };

  const otworzModalEdycji = (obowiazek) => {
    if (!isAdmin) return;
    setEdytowanyObowiazek(obowiazek);
    setNazwaNowegoZadania(obowiazek.nazwa_obowiazku || '');
    const typ = obowiazek.typ_powtarzania || 'dni_tygodnia';
    setTypPowtarzania(typ);

    if (typ === 'dni_tygodnia') {
      const znalezione = DNI_TYGODNIA_OPCJE
        .filter((d) => (obowiazek.dni_tygodnia || '').toUpperCase().includes(d.skrot))
        .map((d) => d.skrot);
      setWybraneDni(znalezione.length > 0 ? znalezione : ['PON']);
    } else {
      setLiczbaWpisana(String(obowiazek.co_ile_dni || 1));
      const opis = (obowiazek.dni_tygodnia || '').toUpperCase();
      if (opis.includes('MIES')) setJednostka('miesiace');
      else if (opis.includes('TYG')) setJednostka('tygodnie');
      else setJednostka('dni');
    }
    setDataRozpoczecia(pobierzJutroPL());
    setWybraniUczestnicy(
      Array.isArray(obowiazek.uczestnicy) && obowiazek.uczestnicy.length > 0
        ? obowiazek.uczestnicy
        : czlonkowie.map((c) => c.id_uzytkownika)
    );
    setKomunikat('');
    setPokazModal(true);
  };

  const zapiszObowiazek = async () => {
    if (!isAdmin) return;
    if (!nazwaNowegoZadania.trim()) {
      setKomunikat('Wpisz nazwę zadania!');
      return;
    }
    if (wybraniUczestnicy.length === 0) {
      setKomunikat('Wybierz co najmniej jedną osobę!');
      return;
    }

    // Walidacja daty rozpoczęcia dla trybu co X dni
    if (typPowtarzania === 'co_ile_dni') {
      const dzisiaj = new Date();
      dzisiaj.setHours(0, 0, 0, 0);
      const parsed = parsujDatePL(dataRozpoczecia);
      if (!parsed) {
        setKomunikat('Wpisz poprawną datę rozpoczęcia (DD.MM.YYYY)!');
        return;
      }
      if (parsed < dzisiaj) {
        setKomunikat(`Wybierz datę po ${formatujDatePL(dzisiaj)}`);
        return;
      }
    }

    const payload = {
      id_rodziny: idRodziny,
      id_uzytkownika_akcja: idUzytkownika,
      nazwa_obowiazku: nazwaNowegoZadania.trim().toUpperCase(),
      typ_powtarzania: typPowtarzania,
      dni_tygodnia: typPowtarzania === 'dni_tygodnia' ? wybraneDni.join(', ') : null,
      liczba: parseInt(liczbaWpisana, 10) || 1,
      jednostka: jednostka,
      data_rozpoczecia: dataRozpoczecia,
      uczestnicy: wybraniUczestnicy,
    };

    try {
      const url = edytowanyObowiazek
        ? `${API_URL}/api/obowiazki/${edytowanyObowiazek.id_obowiazku}`
        : `${API_URL}/api/obowiazki`;
      const method = edytowanyObowiazek ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const rawText = await response.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch (e) {
        data = {};
      }
      if (response.ok) {
        setPokazModal(false);
        setEdytowanyObowiazek(null);
        setKomunikat('');
        zaladujDane();
      } else if (response.status === 404 && rawText.includes('Cannot')) {
        setKomunikat('Zrestartuj serwer Node.js (node server.js), aby zapisać zmiany!');
      } else {
        setKomunikat(data.error || `Błąd serwera (${response.status})`);
      }
    } catch (err) {
      console.error('Błąd połączenia:', err);
      setKomunikat('Błąd połączenia z serwerem! Sprawdź czy node server.js działa.');
    }
  };

  const potwierdzUsuniecieObowiazku = async () => {
    if (!obowiazekDoUsuniecia || !isAdmin) return;
    try {
      const response = await fetch(
        `${API_URL}/api/obowiazki/${obowiazekDoUsuniecia.id_obowiazku}?id_uzytkownika_akcja=${idUzytkownika}`,
        {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id_uzytkownika_akcja: idUzytkownika }),
        }
      );
      if (response.ok) {
        setObowiazekDoUsuniecia(null);
        setRozwinietyId(null);
        zaladujDane();
      }
    } catch (err) {
      console.error('Błąd usuwania obowiązku:', err);
    }
  };

  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }

  return (
    <View style={styles.container}>
      <TopNav navigation={navigation} activeScreen="Zadania" />

      <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.body}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.whiteScreenTitle}>ZADANIA</Text>
            <Text style={styles.familySubtitle}>{nazwaRodziny.toUpperCase()}</Text>
          </View>
          {isAdmin && (
            <TouchableOpacity style={styles.addDashedBtn} onPress={otworzModalDodawania}>
              <Text style={styles.addDashedBtnText}>+ DODAJ OBOWIĄZEK</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.cardsWrap}>
          {obowiazki.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>Brak zdefiniowanych obowiązków.</Text>
              {isAdmin && (
                <Text style={styles.emptySubtext}>
                  Kliknij „+ DODAJ OBOWIĄZEK”, aby utworzyć zadanie z rotacją domowników!
                </Text>
              )}
            </View>
          ) : (
            obowiazki.map((obowiazek, index) => {
              const uczestnicyZadania = (obowiazek.uczestnicy || [])
                .map((id) => czlonkowie.find((c) => c.id_uzytkownika === id))
                .filter(Boolean);
              const kolorZadania =
                mapaPoId[obowiazek.id_obowiazku] || PALETA_KOLOROW[index % PALETA_KOLOROW.length];
              const isExpanded = rozwinietyId === obowiazek.id_obowiazku;

              const aktualnyWykonawca =
                czlonkowie.find((c) => c.id_uzytkownika === obowiazek.aktualny_wykonawca_id) ||
                (obowiazek.aktualny_wykonawca_login
                  ? {
                      id_uzytkownika: obowiazek.aktualny_wykonawca_id,
                      login: obowiazek.aktualny_wykonawca_login,
                    }
                  : uczestnicyZadania[0]);

              const dataStartDisplay = obowiazek.data_utworzenia
                ? formatujDatePL(new Date(obowiazek.data_utworzenia))
                : formatujDatePL(new Date());

              return (
                <View key={obowiazek.id_obowiazku} style={styles.card}>
                  {!isExpanded ? (
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => setRozwinietyId(obowiazek.id_obowiazku)}
                      style={styles.cardTopRow}
                    >
                      <View style={styles.cardLeft}>
                        <View style={[styles.colorBox, { backgroundColor: kolorZadania }]} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardTitle}>{obowiazek.nazwa_obowiazku}</Text>
                          <View style={styles.badgeRepetition}>
                            <Text style={styles.badgeText}>
                              📅 {obowiazek.dni_tygodnia || 'CYKLICZNIE'}
                            </Text>
                          </View>
                        </View>
                      </View>

                      <View style={styles.cardRight}>
                        <View style={styles.avatarsRow}>
                          {uczestnicyZadania.map((czlonek) => {
                            const avatarColor = pobierzKolorAwatara(czlonek.id_uzytkownika);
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
                        <Text style={styles.chevronText}>▽</Text>
                      </View>
                    </TouchableOpacity>
                  ) : (
                    <View>
                      {/* GÓRNA CZĘŚĆ ROZWINIĘTEJ KARTY WG SZKICU */}
                      <View style={styles.expandedTopRow}>
                        <View style={[styles.expandedColorBox, { backgroundColor: kolorZadania }]} />

                        <View style={styles.expandedPanelsWrap}>
                          {/* PANEL 1: NAZWA, POWTARZALNOŚĆ, DATA ROZPOCZĘCIA */}
                          <View style={styles.infoPanel}>
                            <Text style={styles.infoPanelLabel}>NAZWA ZADANIA</Text>
                            <Text style={styles.infoPanelValue}>{obowiazek.nazwa_obowiazku}</Text>

                            <Text style={[styles.infoPanelLabel, { marginTop: 10 }]}>POWTARZALNOŚĆ</Text>
                            <View style={styles.infoFreqPill}>
                              <Text style={styles.infoFreqText}>
                                {obowiazek.dni_tygodnia || 'CYKLICZNIE'}
                              </Text>
                            </View>

                            <Text style={[styles.infoPanelLabel, { marginTop: 10 }]}>DATA ROZPOCZĘCIA</Text>
                            <Text style={styles.infoPanelDate}>{dataStartDisplay}</Text>
                          </View>

                          {/* PANEL 2: OSOBY BIORĄCE UDZIAŁ W ROTACJI */}
                          <View style={styles.infoPanel}>
                            <Text style={styles.infoPanelLabel}>OSOBY BIORĄCE UDZIAŁ W ROTACJI</Text>
                            <View style={styles.rotationUsersList}>
                              {uczestnicyZadania.map((czlonek) => {
                                const avatarColor = pobierzKolorAwatara(czlonek.id_uzytkownika);
                                const initial = (czlonek.login || 'U').substring(0, 2).toUpperCase();
                                return (
                                  <View key={czlonek.id_uzytkownika} style={styles.rotationUserItem}>
                                    <View style={[styles.uniformAvatar, { backgroundColor: avatarColor }]}>
                                      <Text style={styles.uniformAvatarText}>{initial}</Text>
                                    </View>
                                    <Text style={styles.rotationUserName}>{czlonek.login}</Text>
                                  </View>
                                );
                              })}
                            </View>
                          </View>
                        </View>

                        <TouchableOpacity
                          onPress={() => setRozwinietyId(null)}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                          style={styles.collapseBtn}
                        >
                          <Text style={styles.chevronText}>△</Text>
                        </TouchableOpacity>
                      </View>

                      {/* DOLNY PASEK PRZYCISKÓW */}
                      <View style={styles.expandedActionsRow}>
                        <TouchableOpacity
                          style={styles.statsActionBtn}
                          onPress={() => navigation.navigate('Statystyki')}
                        >
                          <Text style={styles.statsActionText}>Zobacz statystyki</Text>
                        </TouchableOpacity>

                        {isAdmin && (
                          <View style={styles.adminRightBtns}>
                            <TouchableOpacity
                              style={styles.editActionBtn}
                              onPress={() => otworzModalEdycji(obowiazek)}
                            >
                              <Text style={styles.editActionText}>Edytuj zadanie</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.deleteActionBtn}
                              onPress={() => setObowiazekDoUsuniecia(obowiazek)}
                            >
                              <Text style={styles.deleteActionText}>Usuń</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </View>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* MODAL DODAWANIA / EDYCJI OBOWIĄZKU (TYLKO ADMIN) */}
      <Modal
        visible={pokazModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setPokazModal(false)}
      >
        <View style={styles.modalOverlay}>
          <ScrollView contentContainerStyle={styles.modalScrollWrap}>
            <View style={styles.modalBox}>
              <Text style={styles.modalTitle}>
                {edytowanyObowiazek ? 'Edytuj obowiązek' : 'Dodaj obowiązek'}
              </Text>
              {edytowanyObowiazek && (
                <Text style={styles.futureInfoText}>
                  {typPowtarzania === 'dni_tygodnia'
                    ? 'Zmiany wejdą w życie od następnego tygodnia (historia pozostaje nienaruszona).'
                    : 'Zmiany wejdą w życie od ustawionej daty rozpoczęcia (historia pozostaje nienaruszona).'}
                </Text>
              )}

              <Text style={styles.modalLabel}>Nazwa zadania:</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="np. Odkurzanie, Podlewanie, Śmieci"
                placeholderTextColor="#9ca3af"
                value={nazwaNowegoZadania}
                onChangeText={setNazwaNowegoZadania}
              />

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
                    { borderLeftWidth: 1.5, borderColor: '#4b72d6' },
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

              <View style={styles.repeatSectionFixed}>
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
                <View style={{ marginTop: 8, zIndex: 3000 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', zIndex: 3000 }}>
                    <View style={{ width: '32%', marginRight: 10 }}>
                      <TextInput
                        style={[styles.modalInput, { textAlign: 'center', fontWeight: 'bold' }]}
                        placeholder="1"
                        placeholderTextColor="#9ca3af"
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

                  <Text style={[styles.modalLabel, { marginTop: 10 }]}>Data rozpoczęcia:</Text>
                  <TextInput
                    style={styles.modalInput}
                    placeholder="DD.MM.YYYY"
                    placeholderTextColor="#9ca3af"
                    value={dataRozpoczecia}
                    onChangeText={(txt) => {
                      setDataRozpoczecia(txt);
                      const dzisiaj = new Date();
                      dzisiaj.setHours(0, 0, 0, 0);
                      const parsed = parsujDatePL(txt);
                      if (parsed && parsed < dzisiaj) {
                        setKomunikat(`Wybierz datę po ${formatujDatePL(dzisiaj)}`);
                      } else if (komunikat.startsWith('Wybierz datę po')) {
                        setKomunikat('');
                      }
                    }}
                  />
                </View>
              )}
              </View>

              <Text style={[styles.modalLabel, { marginTop: 12 }]}>
                Osoby biorące udział (rotacyjnie):
              </Text>
              <View style={styles.membersContainer}>
                {czlonkowie.length === 0 ? (
                  <Text style={{ fontSize: 15, color: '#6b7280', textAlign: 'center', padding: 8 }}>
                    Wczytywanie listy domowników...
                  </Text>
                ) : (
                  czlonkowie.map((czlonek) => {
                    const isChecked = wybraniUczestnicy.includes(czlonek.id_uzytkownika);
                    const avatarColor = pobierzKolorAwatara(czlonek.id_uzytkownika);
                    const initials = (czlonek.login || 'U').substring(0, 2).toUpperCase();
                    return (
                      <TouchableOpacity
                        key={czlonek.id_uzytkownika}
                        style={styles.memberCheckboxRow}
                        onPress={() => toggleUczestnik(czlonek.id_uzytkownika)}
                      >
                        <Checkbox
                          value={isChecked}
                          onValueChange={() => toggleUczestnik(czlonek.id_uzytkownika)}
                          color={isChecked ? '#4b72d6' : undefined}
                          style={{ marginRight: 10 }}
                        />
                        <View style={[styles.uniformAvatar, { backgroundColor: avatarColor, marginRight: 8 }]}>
                          <Text style={styles.uniformAvatarText}>{initials}</Text>
                        </View>
                        <Text style={styles.memberLoginText}>{czlonek.login}</Text>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>

              {komunikat !== '' && <Text style={styles.errorText}>{komunikat}</Text>}

              <TouchableOpacity
                style={[styles.modalActionButton, { backgroundColor: '#4b72d6' }]}
                onPress={zapiszObowiazek}
              >
                <Text style={styles.modalActionText}>
                  {edytowanyObowiazek ? 'Zapisz zmiany' : 'Zapisz obowiązek'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalActionButton, { backgroundColor: '#e2e8f0', marginTop: 8 }]}
                onPress={() => setPokazModal(false)}
              >
                <Text style={[styles.modalActionText, { color: '#1e293b', fontSize: 16 }]}>Anuluj</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* MODAL POTWIERDZENIA USUNIĘCIA Z HISTORII I STATYSTYK */}
      <Modal
        visible={obowiazekDoUsuniecia !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setObowiazekDoUsuniecia(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>{obowiazekDoUsuniecia?.nazwa_obowiazku}</Text>
            <Text style={styles.confirmMessage}>
              Zadanie usunie się ze statystyk i całego kalendarza, czy chcesz kontynuować
            </Text>
            <TouchableOpacity
              style={[styles.modalActionButton, { backgroundColor: '#ef4444' }]}
              onPress={potwierdzUsuniecieObowiazku}
            >
              <Text style={styles.modalActionText}>Tak, usuń</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalActionButton, { backgroundColor: '#e2e8f0', marginTop: 8 }]}
              onPress={() => setObowiazekDoUsuniecia(null)}
            >
              <Text style={[styles.modalActionText, { color: '#1e293b', fontSize: 16 }]}>Anuluj</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#89a8e6',
  },
  bodyScroll: {
    flex: 1,
    backgroundColor: '#89a8e6',
  },
  body: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
    paddingBottom: 50,
  },
  headerRow: {
    width: '100%',
    maxWidth: 920,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
    gap: 10,
  },
  whiteScreenTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: '#ffffff',
    fontFamily: 'common font',
  },
  familySubtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#eef2ff',
    fontFamily: 'common font',
    marginTop: 2,
  },
  addDashedBtn: {
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.85)',
    borderStyle: 'dashed',
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  addDashedBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
    fontFamily: 'common font',
  },
  cardsWrap: {
    width: '100%',
    maxWidth: 920,
  },
  card: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#1e3a8a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    paddingRight: 10,
    gap: 14,
  },
  colorBox: {
    width: 48,
    height: 48,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    fontFamily: 'common font',
    color: '#111827',
    marginBottom: 5,
  },
  badgeRepetition: {
    backgroundColor: '#dbe6f8',
    borderRadius: 8,
    paddingVertical: 3,
    paddingHorizontal: 9,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'common font',
    color: '#1e293b',
  },
  cardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: -6,
    borderWidth: 2,
    borderColor: '#fff',
  },
  avatarText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
    fontFamily: 'common font',
  },
  chevronText: {
    fontSize: 15,
    color: '#64748b',
    fontWeight: 'bold',
  },
  expandedTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  expandedColorBox: {
    width: 54,
    height: 54,
    borderRadius: 6,
    marginTop: 6,
  },
  expandedPanelsWrap: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  infoPanel: {
    flex: 1,
    minWidth: 180,
    backgroundColor: '#f4f6fb',
    borderRadius: 8,
    padding: 12,
  },
  infoPanelLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6b7280',
    letterSpacing: 0.4,
    marginBottom: 4,
    fontFamily: 'common font',
  },
  infoPanelValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#111827',
    fontFamily: 'common font',
  },
  infoFreqPill: {
    backgroundColor: '#dbe6f8',
    borderRadius: 4,
    paddingVertical: 3,
    paddingHorizontal: 8,
    alignSelf: 'flex-start',
  },
  infoFreqText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#111827',
    fontFamily: 'common font',
  },
  infoPanelDate: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
    fontFamily: 'common font',
  },
  rotationUsersList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  rotationUserItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingVertical: 4,
    paddingHorizontal: 7,
    borderRadius: 6,
    gap: 6,
  },
  uniformAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uniformAvatarText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
    fontFamily: 'common font',
  },
  repeatSectionFixed: {
    minHeight: 135,
    justifyContent: 'flex-start',
  },
  rotationUserName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    fontFamily: 'common font',
  },
  collapseBtn: {
    padding: 6,
    alignSelf: 'center',
  },
  expandedActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    flexWrap: 'wrap',
    gap: 10,
  },
  statsActionBtn: {
    backgroundColor: '#e2e8f0',
    borderRadius: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  statsActionText: {
    color: '#1e293b',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'common font',
  },
  adminRightBtns: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  editActionBtn: {
    backgroundColor: '#4b72d6',
    borderRadius: 6,
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  editActionText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'common font',
  },
  deleteActionBtn: {
    backgroundColor: '#fee2e2',
    borderRadius: 6,
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  deleteActionText: {
    color: '#dc2626',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'common font',
  },
  emptyContainer: {
    backgroundColor: '#ffffff',
    padding: 24,
    borderRadius: 18,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'common font',
    color: '#111827',
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 14,
    fontFamily: 'common font',
    color: '#6b7280',
    marginTop: 6,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 15,
  },
  modalScrollWrap: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  modalBox: {
    width: 440,
    maxWidth: '94%',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
    fontFamily: 'common font',
    textAlign: 'center',
    marginBottom: 10,
  },
  futureInfoText: {
    fontSize: 12,
    color: '#4b72d6',
    backgroundColor: '#f1f5fd',
    padding: 8,
    borderRadius: 8,
    textAlign: 'center',
    marginBottom: 8,
    fontWeight: '600',
  },
  confirmMessage: {
    fontSize: 15,
    color: '#374151',
    textAlign: 'center',
    marginBottom: 12,
    fontFamily: 'common font',
  },
  modalLabel: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'common font',
    color: '#374151',
    marginTop: 8,
    marginBottom: 4,
  },
  modalInput: {
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    fontSize: 16,
    fontFamily: 'common font',
    padding: 10,
    borderRadius: 10,
    color: '#111827',
  },
  toggleContainer: {
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: '#4b72d6',
    borderRadius: 10,
    overflow: 'hidden',
    marginVertical: 4,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  toggleButtonActive: {
    backgroundColor: '#4b72d6',
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'common font',
    color: '#4b72d6',
  },
  toggleTextActive: {
    color: '#ffffff',
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    gap: 4,
  },
  dayButton: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  dayButtonActive: {
    backgroundColor: '#4b72d6',
    borderColor: '#4b72d6',
  },
  dayButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
  },
  dayButtonTextActive: {
    color: '#ffffff',
  },
  dropdownPickerStyle: {
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    height: 46,
  },
  dropdownPickerText: {
    fontSize: 16,
    fontFamily: 'common font',
    color: '#111827',
  },
  dropdownContainerStyle: {
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    borderRadius: 10,
  },
  membersContainer: {
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    padding: 10,
    borderRadius: 10,
    marginTop: 4,
    maxHeight: 160,
  },
  memberCheckboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 5,
  },
  memberLoginText: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'common font',
    color: '#111827',
  },
  memberRoleText: {
    fontSize: 13,
    color: '#6b7280',
    marginLeft: 6,
  },
  errorText: {
    fontSize: 14,
    color: '#ef4444',
    marginTop: 8,
    textAlign: 'center',
    fontFamily: 'common font',
    fontWeight: '600',
  },
  modalActionButton: {
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
    marginTop: 14,
  },
  modalActionText: {
    fontSize: 16,
    color: '#ffffff',
    fontWeight: '700',
    fontFamily: 'common font',
  },
});
