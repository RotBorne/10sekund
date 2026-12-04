import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Platform, Modal, TextInput } from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useEffect, useMemo } from 'react';
import TopNav from './topnav';
import { getSessionUser, setSessionUser } from './session';
import { zbudujMapeKolorowObowiazkow, pobierzKolorAwatara, PALETA_KOLOROW } from './kolory';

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

const IkonaLudzika = ({ wykonane }) => (
  <View style={[styles.personIconWrap, wykonane && { opacity: 0.45 }]}>
    <View style={styles.personHead} />
    <View style={styles.personBody} />
  </View>
);

export default function Kalendarz({ navigation, route }) {
  const sessionUser = getSessionUser() || route?.params?.user;
  const userLogin = sessionUser?.login || route?.params?.login || '';
  const [idRodziny, setIdRodziny] = useState(sessionUser?.id_rodziny || null);
  const [idUzytkownika, setIdUzytkownika] = useState(sessionUser?.id_uzytkownika || null);
  const [typMieszkanca, setTypMieszkanca] = useState(sessionUser?.typ_mieszkanca || 'czlonek');

  const isAdmin = typMieszkanca === 'admin';

  const [zadaniaKalendarza, setZadaniaKalendarza] = useState([]);
  const [obowiazki, setObowiazki] = useState([]);
  const [poczatekTygodnia, setPoczatekTygodnia] = useState(pobierzPoczatekTygodnia(new Date()));
  const [wybraneZadanieKal, setWybraneZadanieKal] = useState(null);
  const [nowaNazwaZadania, setNowaNazwaZadania] = useState('');
  const [komunikatAkcji, setKomunikatAkcji] = useState('');
  const [potwierdzUsuniecie, setPotwierdzUsuniecie] = useState(false);

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  const { mapaPoNazwie } = useMemo(() => zbudujMapeKolorowObowiazkow(obowiazki), [obowiazki]);

  const pobierzZadaniaKalendarza = async () => {
    const activeSession = getSessionUser() || route?.params?.user;
    let resolvedRodzinaId = activeSession?.id_rodziny || idRodziny;
    let resolvedUserId = activeSession?.id_uzytkownika || idUzytkownika;
    const loginDoZapytania = activeSession?.login || userLogin;

    if (loginDoZapytania) {
      try {
        const resUser = await fetch(`${API_URL}/api/uzytkownik-pelne-dane/${loginDoZapytania}`);
        if (resUser.ok) {
          const userData = await resUser.json();
          if (userData.id_rodziny) {
            resolvedRodzinaId = userData.id_rodziny;
            setIdRodziny(userData.id_rodziny);
          }
          if (userData.id_uzytkownika) {
            resolvedUserId = userData.id_uzytkownika;
            setIdUzytkownika(userData.id_uzytkownika);
          }
          if (userData.typ_mieszkanca) {
            setTypMieszkanca(userData.typ_mieszkanca);
          }
          setSessionUser({ ...(activeSession || {}), ...userData });
        }
      } catch (errUser) {
        console.error('Błąd dociągania danych użytkownika:', errUser);
      }
    }

    if (!resolvedRodzinaId) return;

    try {
      const [resZad, resObow] = await Promise.all([
        fetch(`${API_URL}/api/zadania-kalendarz/${resolvedRodzinaId}`),
        fetch(`${API_URL}/api/obowiazki/${resolvedRodzinaId}`),
      ]);
      const dataZad = await resZad.json();
      if (resZad.ok && Array.isArray(dataZad)) {
        setZadaniaKalendarza(dataZad);
      }
      if (resObow.ok) {
        const dataObow = await resObow.json();
        if (Array.isArray(dataObow)) setObowiazki(dataObow);
      }
    } catch (error) {
      console.error('Błąd podczas pobierania zadań kalendarza:', error);
    }
  };

  useEffect(() => {
    pobierzZadaniaKalendarza();
    const unsubscribe = navigation?.addListener?.('focus', () => {
      pobierzZadaniaKalendarza();
    });
    return unsubscribe;
  }, [idRodziny, userLogin, navigation]);

  const otworzModalZadania = (zadanie) => {
    setKomunikatAkcji('');
    setNowaNazwaZadania(zadanie.nazwa_zadania || '');
    setPotwierdzUsuniecie(false);
    setWybraneZadanieKal(zadanie);
  };

  const zmienStatusZadaniaKal = async (zadanie, aktualnyStatus) => {
    if (Number(zadanie.id_uzytkownika) !== Number(idUzytkownika)) return;

    try {
      const res = await fetch(`${API_URL}/api/zadania/${zadanie.id_zadania}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          czy_wykonane: !aktualnyStatus,
          id_uzytkownika_akcja: idUzytkownika,
        }),
      });
      if (res.ok) {
        setZadaniaKalendarza((prev) =>
          prev.map((z) =>
            Number(z.id_zadania) === Number(zadanie.id_zadania)
              ? { ...z, czy_wykonane: !aktualnyStatus }
              : z
          )
        );
        setWybraneZadanieKal((prev) =>
          prev && Number(prev.id_zadania) === Number(zadanie.id_zadania)
            ? { ...prev, czy_wykonane: !aktualnyStatus }
            : prev
        );
      }
    } catch (err) {
      console.error('Błąd zmiany statusu zadania:', err);
    }
  };

  const zapiszNazweZadania = async () => {
    if (!wybraneZadanieKal || !nowaNazwaZadania.trim()) {
      setKomunikatAkcji('Wpisz nową nazwę zadania.');
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/zadania/${wybraneZadanieKal.id_zadania}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nazwa_zadania: nowaNazwaZadania.trim(),
          id_uzytkownika_akcja: idUzytkownika,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setKomunikatAkcji('');
        await pobierzZadaniaKalendarza();
        setWybraneZadanieKal((prev) =>
          prev ? { ...prev, nazwa_zadania: data.nazwa_zadania || nowaNazwaZadania.trim() } : null
        );
      } else {
        setKomunikatAkcji(data.error || 'Nie udało się zmienić nazwy.');
      }
    } catch (err) {
      console.error('Błąd zmiany nazwy:', err);
      setKomunikatAkcji('Błąd połączenia z serwerem.');
    }
  };

  const przejmijZadanie = async (zadanie) => {
    if (!idUzytkownika || !zadanie) return;
    setKomunikatAkcji('');
    try {
      const res = await fetch(`${API_URL}/api/zadania/${zadanie.id_zadania}/przejmij`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_uzytkownika_nowego: idUzytkownika }),
      });
      const data = await res.json();
      if (res.ok) {
        setWybraneZadanieKal(null);
        await pobierzZadaniaKalendarza();
      } else {
        setKomunikatAkcji(data.error || 'Nie udało się przypisać zadania.');
      }
    } catch (err) {
      console.error('Błąd przejmowania zadania:', err);
      setKomunikatAkcji('Błąd połączenia z serwerem.');
    }
  };

  const usunZadanieKal = async () => {
    if (!wybraneZadanieKal) return;
    try {
      const res = await fetch(
        `${API_URL}/api/zadania/${wybraneZadanieKal.id_zadania}?id_uzytkownika_akcja=${idUzytkownika}`,
        {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id_uzytkownika_akcja: idUzytkownika }),
        }
      );
      if (res.ok) {
        setPotwierdzUsuniecie(false);
        setWybraneZadanieKal(null);
        await pobierzZadaniaKalendarza();
      } else {
        const data = await res.json().catch(() => ({}));
        setKomunikatAkcji(data.error || 'Nie udało się usunąć zadania.');
        setPotwierdzUsuniecie(false);
      }
    } catch (err) {
      console.error('Błąd usuwania zadania:', err);
      setKomunikatAkcji('Błąd połączenia z serwerem.');
      setPotwierdzUsuniecie(false);
    }
  };

  const dzisiajIso = formatujDateDoBazy(new Date());
  const dniTygodniaNazwy = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];
  const dniTygodnia = dniTygodniaNazwy.map((nazwa, index) => {
    const d = new Date(poczatekTygodnia);
    d.setDate(d.getDate() + index);
    const isoDate = formatujDateDoBazy(d);
    return {
      nazwa,
      isoDate,
      displayDate: formatujDateNaPL(d),
      isToday: isoDate === dzisiajIso,
    };
  });

  const koniecTygodnia = new Date(poczatekTygodnia);
  koniecTygodnia.setDate(koniecTygodnia.getDate() + 6);
  const zakresEtykieta = `${formatujDateNaPL(poczatekTygodnia).slice(0, 5)} – ${formatujDateNaPL(koniecTygodnia).slice(0, 5)}`;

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

  const czyMojeZadanieModal =
    wybraneZadanieKal && Number(wybraneZadanieKal.id_uzytkownika) === Number(idUzytkownika);

  const czyRotacyjneModal = wybraneZadanieKal?.czas_powtarzania === 'rotacyjne';

  const czyMoznaPrzejac =
    wybraneZadanieKal &&
    czyRotacyjneModal &&
    !wybraneZadanieKal.czy_wykonane &&
    !czyMojeZadanieModal;

  const czyMozeEdytowacLubUsunac =
    wybraneZadanieKal && (czyRotacyjneModal ? isAdmin : czyMojeZadanieModal);

  return (
    <View style={styles.container}>
      <TopNav navigation={navigation} activeScreen="Kalendarz" />

      <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.body}>
        <Text style={styles.whiteHeaderTitle}>Kalendarz</Text>

        <View style={styles.weekPill}>
          <TouchableOpacity onPress={poprzedniTydzien} style={styles.weekArrowBtn}>
            <Text style={styles.weekArrowText}>◀</Text>
          </TouchableOpacity>
          <Text style={styles.weekRangeText}>{zakresEtykieta}</Text>
          <TouchableOpacity onPress={nastepnyTydzien} style={styles.weekArrowBtn}>
            <Text style={styles.weekArrowText}>▶</Text>
          </TouchableOpacity>
        </View>

        {dniTygodnia.map((dzien) => {
          const zadaniaDlaDnia = zadaniaKalendarza.filter((z) => {
            if (!z.data_zadania) return false;
            return z.data_zadania.substring(0, 10) === dzien.isoDate;
          });

          return (
            <View
              key={dzien.isoDate}
              style={[styles.dayCard, dzien.isToday && styles.dayCardToday]}
            >
              <View style={styles.dayCardHeader}>
                <View style={styles.dayTitleRow}>
                  <Text style={styles.dayName}>{dzien.nazwa}</Text>
                  {dzien.isToday && (
                    <View style={styles.todayBadge}>
                      <Text style={styles.todayBadgeText}>DZISIAJ</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.dayDate}>{dzien.displayDate}</Text>
              </View>

              {zadaniaDlaDnia.length === 0 ? (
                <Text style={styles.emptyDayText}>Brak zadań</Text>
              ) : (
                zadaniaDlaDnia.map((zadanie, idx) => {
                  const isRotacyjne = zadanie.czas_powtarzania === 'rotacyjne';
                  const nazwaUpper = (zadanie.nazwa_zadania || '').trim().toUpperCase();
                  const kolorZadania =
                    mapaPoNazwie[nazwaUpper] || PALETA_KOLOROW[idx % PALETA_KOLOROW.length];
                  const avatarColor = pobierzKolorAwatara(zadanie.id_uzytkownika);
                  const initials = (zadanie.login || 'U').substring(0, 2).toUpperCase();
                  const czyMoje = Number(zadanie.id_uzytkownika) === Number(idUzytkownika);

                  return (
                    <View key={zadanie.id_zadania} style={styles.taskRow}>
                      <View style={styles.taskLeft}>
                        <TouchableOpacity
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                          onPress={() => {
                            if (czyMoje) {
                              zmienStatusZadaniaKal(zadanie, zadanie.czy_wykonane);
                            } else {
                              otworzModalZadania(zadanie);
                            }
                          }}
                        >
                          {isRotacyjne ? (
                            <View style={[styles.taskSquare, { backgroundColor: kolorZadania }]}>
                              {zadanie.czy_wykonane ? <Text style={styles.checkMark}>✓</Text> : null}
                            </View>
                          ) : (
                            <IkonaLudzika wykonane={zadanie.czy_wykonane} />
                          )}
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={{ flex: 1 }}
                          onPress={() => otworzModalZadania(zadanie)}
                        >
                          <Text
                            style={[
                              styles.taskName,
                              zadanie.czy_wykonane && styles.taskNameDone,
                            ]}
                          >
                            {zadanie.nazwa_zadania}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      {/* Prawa strona: Awatar + nazwa użytkownika (bez @) */}
                      <View style={styles.ownerPill}>
                        <View style={[styles.ownerAvatar, { backgroundColor: avatarColor }]}>
                          <Text style={styles.ownerAvatarText}>{initials}</Text>
                        </View>
                        <Text style={styles.ownerLogin}>{zadanie.login || 'użytkownik'}</Text>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          );
        })}
      </ScrollView>

      {/* MODAL AKCJI NA ZADANIU W KALENDARZU */}
      <Modal
        visible={wybraneZadanieKal !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setWybraneZadanieKal(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>{wybraneZadanieKal?.nazwa_zadania}</Text>
            <View style={styles.modalMetaRow}>
              <Text style={styles.modalMetaText}>Przypisane do: </Text>
              <View style={styles.ownerPill}>
                <View
                  style={[
                    styles.ownerAvatar,
                    { backgroundColor: pobierzKolorAwatara(wybraneZadanieKal?.id_uzytkownika) },
                  ]}
                >
                  <Text style={styles.ownerAvatarText}>
                    {(wybraneZadanieKal?.login || 'U').substring(0, 2).toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.ownerLogin}>{wybraneZadanieKal?.login || 'użytkownik'}</Text>
              </View>
            </View>

            {/* STATUS: MOŻE ZMIENIAĆ WYŁĄCZNIE WŁAŚCICIEL ZADANIA */}
            {czyMojeZadanieModal ? (
              <View style={styles.rowModal}>
                <Text style={styles.labelModal}>STATUS</Text>
                <View style={styles.toggleContainer}>
                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      wybraneZadanieKal?.czy_wykonane && styles.toggleButtonActive,
                    ]}
                    onPress={() => {
                      if (wybraneZadanieKal && !wybraneZadanieKal.czy_wykonane) {
                        zmienStatusZadaniaKal(wybraneZadanieKal, false);
                      }
                    }}
                  >
                    <Text
                      style={[
                        styles.toggleText,
                        wybraneZadanieKal?.czy_wykonane && styles.toggleTextActive,
                      ]}
                    >
                      WYKONANE
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.toggleButton,
                      { borderLeftWidth: 1.5, borderColor: '#4b72d6' },
                      !wybraneZadanieKal?.czy_wykonane && styles.toggleButtonActive,
                    ]}
                    onPress={() => {
                      if (wybraneZadanieKal && wybraneZadanieKal.czy_wykonane) {
                        zmienStatusZadaniaKal(wybraneZadanieKal, true);
                      }
                    }}
                  >
                    <Text
                      style={[
                        styles.toggleText,
                        !wybraneZadanieKal?.czy_wykonane && styles.toggleTextActive,
                      ]}
                    >
                      NIE WYKONANE
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View style={styles.readOnlyStatusBox}>
                <Text style={styles.readOnlyStatusText}>
                  Status: {wybraneZadanieKal?.czy_wykonane ? 'Wykonane ✓' : 'Nie wykonane'}
                </Text>
                <Text style={styles.readOnlyHintText}>
                  Tylko przypisana osoba może oznaczyć to zadanie jako wykonane.
                </Text>
              </View>
            )}

            {/* PRZYCISK PRZEJĘCIA ZADANIA — WIDOCZNY WYŁĄCZNIE DLA NIEWYKONANYCH ZADAŃ ROTACYJNYCH INNEJ OSOBY */}
            {czyMoznaPrzejac && (
              <TouchableOpacity
                style={styles.takeoverBtn}
                onPress={() => przejmijZadanie(wybraneZadanieKal)}
              >
                <Text style={styles.takeoverBtnText}>Przypisz sobie zadanie</Text>
              </TouchableOpacity>
            )}

            {/* SZYBKA ZMIANA NAZWY I USUWANIE (ADMIN DLA ROTACYJNYCH, WŁAŚCICIEL DLA INDYWIDUALNYCH) */}
            {czyMozeEdytowacLubUsunac && (
              <View style={styles.editSection}>
                <Text style={styles.editLabel}>Zmień nazwę zadania:</Text>
                <View style={styles.editRow}>
                  <TextInput
                    style={styles.editInput}
                    value={nowaNazwaZadania}
                    onChangeText={setNowaNazwaZadania}
                    placeholder="Nowa nazwa"
                  />
                  <TouchableOpacity style={styles.saveNameBtn} onPress={zapiszNazweZadania}>
                    <Text style={styles.saveNameBtnText}>Zapisz</Text>
                  </TouchableOpacity>
                </View>

                {!potwierdzUsuniecie ? (
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => setPotwierdzUsuniecie(true)}
                  >
                    <Text style={styles.deleteBtnText}>Usuń zadanie</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.confirmBox}>
                    <Text style={styles.confirmText}>
                      Zadanie usunie się ze statystyk i całego kalendarza, czy chcesz kontynuować
                    </Text>
                    <View style={styles.confirmButtonsRow}>
                      <TouchableOpacity style={styles.confirmYesBtn} onPress={usunZadanieKal}>
                        <Text style={styles.confirmYesText}>Tak, usuń</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.confirmNoBtn}
                        onPress={() => setPotwierdzUsuniecie(false)}
                      >
                        <Text style={styles.confirmNoText}>Anuluj</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            )}

            {komunikatAkcji !== '' && (
              <Text style={styles.errorText}>{komunikatAkcji}</Text>
            )}

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setWybraneZadanieKal(null)}
            >
              <Text style={styles.closeBtnText}>Zamknij</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#89a8e6' },
  bodyScroll: { flex: 1, backgroundColor: '#89a8e6' },
  body: {
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 14,
    paddingBottom: 50,
  },
  whiteHeaderTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#ffffff',
    fontFamily: 'common font',
    marginBottom: 8,
  },
  weekPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 18,
    marginBottom: 18,
    gap: 18,
  },
  weekArrowBtn: { paddingHorizontal: 6 },
  weekArrowText: { color: '#ffffff', fontSize: 16, fontWeight: 'bold' },
  weekRangeText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'common font',
  },
  dayCard: {
    width: '100%',
    maxWidth: 920,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#5a82e0',
    borderRadius: 18,
    padding: 15,
    marginBottom: 12,
    shadowColor: '#1e3a8a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  dayCardToday: {
    borderWidth: 3,
    borderColor: '#f5c518',
    shadowColor: '#f5c518',
    shadowOpacity: 0.35,
  },
  dayCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    paddingBottom: 8,
    marginBottom: 8,
  },
  dayTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dayName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    fontFamily: 'common font',
  },
  todayBadge: {
    backgroundColor: '#4b72d6',
    borderRadius: 999,
    paddingVertical: 2,
    paddingHorizontal: 9,
  },
  todayBadgeText: { color: '#ffffff', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  dayDate: { fontSize: 14, fontWeight: '600', color: '#374151', fontFamily: 'common font' },
  emptyDayText: { fontSize: 14, color: '#9ca3af', fontFamily: 'common font', paddingVertical: 4 },
  taskRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 7,
  },
  taskLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
    gap: 10,
  },
  taskSquare: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: { fontSize: 13, fontWeight: '900', color: '#111827' },
  personIconWrap: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  personHead: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#9ca3af', marginBottom: 2 },
  personBody: {
    width: 15,
    height: 8,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    backgroundColor: '#9ca3af',
  },
  taskName: { fontSize: 16, fontWeight: '700', color: '#111827', fontFamily: 'common font' },
  taskNameDone: { textDecorationLine: 'line-through', color: '#9ca3af' },
  ownerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5fd',
    borderRadius: 999,
    paddingVertical: 4,
    paddingLeft: 4,
    paddingRight: 10,
    gap: 6,
  },
  ownerAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownerAvatarText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  ownerLogin: { fontSize: 13, fontWeight: '600', color: '#334155', fontFamily: 'common font' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalBox: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 24,
    width: '92%',
    maxWidth: 440,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
    fontFamily: 'common font',
    textAlign: 'center',
  },
  modalMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    marginBottom: 14,
  },
  modalMetaText: { fontSize: 13, color: '#64748b', fontFamily: 'common font' },
  rowModal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 8,
  },
  labelModal: { fontSize: 15, fontFamily: 'common font', color: '#111827', fontWeight: '700' },
  toggleContainer: {
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: '#4b72d6',
    borderRadius: 10,
    overflow: 'hidden',
  },
  toggleButton: { paddingVertical: 8, paddingHorizontal: 12, backgroundColor: '#ffffff' },
  toggleButtonActive: { backgroundColor: '#4b72d6' },
  toggleText: { fontSize: 12, fontWeight: '700', fontFamily: 'common font', color: '#4b72d6' },
  toggleTextActive: { color: '#ffffff' },
  readOnlyStatusBox: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    marginVertical: 6,
    alignItems: 'center',
  },
  readOnlyStatusText: { fontSize: 15, fontWeight: '700', color: '#334155', fontFamily: 'common font' },
  readOnlyHintText: { fontSize: 12, color: '#64748b', fontFamily: 'common font', marginTop: 3, textAlign: 'center' },
  takeoverBtn: {
    width: '100%',
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#2563eb',
    alignItems: 'center',
  },
  takeoverBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '800', fontFamily: 'common font' },
  editSection: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  editLabel: { fontSize: 13, fontWeight: '700', color: '#374151', marginBottom: 6, fontFamily: 'common font' },
  editRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  editInput: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    fontSize: 15,
    color: '#111827',
  },
  saveNameBtn: {
    backgroundColor: '#4b72d6',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  saveNameBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  deleteBtn: {
    width: '100%',
    marginTop: 10,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
  },
  deleteBtnText: { color: '#dc2626', fontSize: 14, fontWeight: '700', fontFamily: 'common font' },
  confirmBox: {
    marginTop: 10,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    padding: 12,
  },
  confirmText: { fontSize: 13, color: '#991b1b', textAlign: 'center', fontWeight: '600', marginBottom: 10 },
  confirmButtonsRow: { flexDirection: 'row', gap: 8 },
  confirmYesBtn: {
    flex: 1,
    backgroundColor: '#ef4444',
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  confirmYesText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  confirmNoBtn: {
    flex: 1,
    backgroundColor: '#e2e8f0',
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  confirmNoText: { color: '#1e293b', fontWeight: '700', fontSize: 14 },
  errorText: { color: '#ef4444', fontSize: 13, textAlign: 'center', marginTop: 8, fontFamily: 'common font' },
  closeBtn: {
    width: '100%',
    marginTop: 10,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
  },
  closeBtnText: { color: '#1e293b', fontSize: 15, fontWeight: '700', fontFamily: 'common font' },
});
