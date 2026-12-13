import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, ScrollView, Platform, TouchableOpacity, Modal } from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useEffect, useMemo } from 'react';
import TopNav from './topnav';
import { getSessionUser, setSessionUser } from './session';
import { pobierzKolorAwatara, zbudujMapeKolorowObowiazkow, PALETA_KOLOROW } from './kolory';

const API_URL = Platform.OS === 'web'
  ? 'http://localhost:5000'
  : 'http://10.0.2.2:5000';

const NAZWY_MIESIECY = [
  'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
  'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień',
];

export default function Statystyki({ navigation, route }) {
  const sessionUser = getSessionUser() || route?.params?.user;
  const userLogin = sessionUser?.login || route?.params?.login || '';
  const [idRodziny, setIdRodziny] = useState(sessionUser?.id_rodziny || null);

  const teraz = new Date();
  const biezacyRok = teraz.getFullYear();
  const biezacyMiesiac = teraz.getMonth() + 1;

  const [okres, setOkres] = useState('30dni'); // '30dni' | 'miesiac' | 'calosc'
  const [wybranyMiesiac, setWybranyMiesiac] = useState({ rok: biezacyRok, miesiac: biezacyMiesiac });
  const [dataZalozenia, setDataZalozenia] = useState({ rok: biezacyRok, miesiac: biezacyMiesiac });
  const [wybranyRokWModalu, setWybranyRokWModalu] = useState(biezacyRok);
  const [pokazPickerMiesiecy, setPokazPickerMiesiecy] = useState(false);

  const [podsumowanie, setPodsumowanie] = useState({ wykonano_lacznie: 0, domownicy: [] });
  const [zadaniaStat, setZadaniaStat] = useState([]);
  const [obowiazki, setObowiazki] = useState([]);

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  const { mapaPoNazwie } = useMemo(() => zbudujMapeKolorowObowiazkow(obowiazki), [obowiazki]);

  const pobierzStatystyki = async (aktywnyOkres = okres, aktywnyMiesiac = wybranyMiesiac) => {
    const activeSession = getSessionUser() || route?.params?.user;
    let resolvedRodzinaId = activeSession?.id_rodziny || idRodziny;
    const loginDoZapytania = activeSession?.login || userLogin;

    if (!resolvedRodzinaId && loginDoZapytania) {
      try {
        const resU = await fetch(`${API_URL}/api/uzytkownik-pelne-dane/${loginDoZapytania}`);
        if (resU.ok) {
          const uData = await resU.json();
          if (uData.id_rodziny) {
            resolvedRodzinaId = uData.id_rodziny;
            setIdRodziny(uData.id_rodziny);
          }
          setSessionUser({ ...(activeSession || {}), ...uData });
        }
      } catch (e) {
        console.error('Błąd dociągania sesji:', e);
      }
    }

    if (!resolvedRodzinaId) return;

    let query = `?okres=${aktywnyOkres}`;
    if (aktywnyOkres === 'miesiac' && aktywnyMiesiac) {
      query += `&rok=${aktywnyMiesiac.rok}&miesiac=${aktywnyMiesiac.miesiac}`;
    }

    try {
      const [resStat, resObow] = await Promise.all([
        fetch(`${API_URL}/api/statystyki/${resolvedRodzinaId}${query}`),
        fetch(`${API_URL}/api/obowiazki/${resolvedRodzinaId}`),
      ]);
      const dataStat = await resStat.json();
      if (resStat.ok) {
        const pod = dataStat.podsumowanie || {};
        setPodsumowanie({
          wykonano_lacznie: pod.wykonano_lacznie ?? pod.wykonane ?? 0,
          domownicy: Array.isArray(pod.domownicy)
            ? pod.domownicy
            : (Array.isArray(dataStat.domownicy) ? dataStat.domownicy : []),
        });
        setZadaniaStat(Array.isArray(dataStat.zadania) ? dataStat.zadania : []);
        if (dataStat.data_zalozenia_rodziny?.rok && dataStat.data_zalozenia_rodziny?.miesiac) {
          setDataZalozenia(dataStat.data_zalozenia_rodziny);
        }
      }
      if (resObow.ok) {
        const dataObow = await resObow.json();
        if (Array.isArray(dataObow)) setObowiazki(dataObow);
      }
    } catch (err) {
      console.error('Błąd pobierania statystyk:', err);
    }
  };

  useEffect(() => {
    pobierzStatystyki();
    const unsubscribe = navigation?.addListener?.('focus', () => {
      pobierzStatystyki();
    });
    return unsubscribe;
  }, [idRodziny, userLogin, navigation]);

  const wybierzOkres = (nowyOkres, miesiacObj = wybranyMiesiac) => {
    setOkres(nowyOkres);
    if (miesiacObj) setWybranyMiesiac(miesiacObj);
    pobierzStatystyki(nowyOkres, miesiacObj);
  };

  // Zwraca wyłącznie miesiące od daty założenia rodziny do bieżącego miesiąca
  const pobierzMiesiaceDlaRoku = (rok) => {
    const minMiesiac = rok === dataZalozenia.rok ? dataZalozenia.miesiac : 1;
    const maxMiesiac = rok === biezacyRok ? biezacyMiesiac : 12;
    const lista = [];
    for (let m = maxMiesiac; m >= minMiesiac; m--) {
      lista.push({ rok, miesiac: m });
    }
    return lista;
  };

  const zmienRokWSelektorze = (delta) => {
    const nowyRok = wybranyRokWModalu + delta;
    if (nowyRok >= dataZalozenia.rok && nowyRok <= biezacyRok) {
      setWybranyRokWModalu(nowyRok);
    }
  };

  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }

  const etykietaMiesiaca = wybranyMiesiac
    ? `${NAZWY_MIESIECY[(wybranyMiesiac.miesiac - 1) % 12]} ${wybranyMiesiac.rok}`
    : 'Wybierz miesiąc';

  const domownicyLista = Array.isArray(podsumowanie?.domownicy) ? podsumowanie.domownicy : [];
  const wykonanoLacznie = podsumowanie?.wykonano_lacznie || 0;
  const miesiaceWRoku = pobierzMiesiaceDlaRoku(wybranyRokWModalu);

  return (
    <View style={styles.container}>
      <TopNav navigation={navigation} activeScreen="Statystyki" />

      <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.body}>
        {/* NAGŁÓWEK + SELEKTOR OKRESU */}
        <View style={styles.topHeaderRow}>
          <Text style={styles.screenTitle}>Statystyki</Text>

          <View style={styles.periodPill}>
            <TouchableOpacity
              style={[styles.periodBtn, okres === '30dni' && styles.periodBtnActive]}
              onPress={() => wybierzOkres('30dni')}
            >
              <Text style={[styles.periodBtnText, okres === '30dni' && styles.periodBtnTextActive]}>
                Ostatni miesiąc
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.periodBtn, okres === 'miesiac' && styles.periodBtnActive]}
              onPress={() => {
                setWybranyRokWModalu(wybranyMiesiac?.rok || biezacyRok);
                setPokazPickerMiesiecy(true);
              }}
            >
              <Text style={[styles.periodBtnText, okres === 'miesiac' && styles.periodBtnTextActive]}>
                {etykietaMiesiaca} ⌄
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.periodBtn, okres === 'calosc' && styles.periodBtnActive]}
              onPress={() => wybierzOkres('calosc')}
            >
              <Text style={[styles.periodBtnText, okres === 'calosc' && styles.periodBtnTextActive]}>
                Całość
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* KARTA 1: PODSUMOWANIE OGÓLNE */}
        <View style={styles.card}>
          <View style={styles.summaryTopRow}>
            <View style={styles.summaryTitleLeft}>
              <View style={styles.homeIconBox}>
                <Text style={styles.homeIconText}>🏠</Text>
              </View>
              <View>
                <Text style={styles.summaryOverline}>PODSUMOWANIE OGÓLNE</Text>
                <Text style={styles.summaryTitle}>Wszystkie zadania w domu</Text>
              </View>
            </View>
            <View style={styles.summaryTotalRight}>
              <Text style={styles.totalLabel}>Wykonano łącznie</Text>
              <Text style={styles.totalNumber}>{wykonanoLacznie} razy</Text>
            </View>
          </View>

          <Text style={styles.barLabel}>Procentowy udział domowników</Text>
          <View style={styles.multiBar}>
            {domownicyLista.length === 0 || wykonanoLacznie === 0 ? (
              <View style={[styles.barSegment, { flex: 1, backgroundColor: '#e2e8f0' }]} />
            ) : (
              domownicyLista.map((osoba) => {
                if (!osoba.wykonane) return null;
                return (
                  <View
                    key={osoba.id_uzytkownika}
                    style={[
                      styles.barSegment,
                      {
                        flex: osoba.wykonane,
                        backgroundColor: pobierzKolorAwatara(osoba.id_uzytkownika),
                      },
                    ]}
                  />
                );
              })
            )}
          </View>

          <View style={styles.membersGrid}>
            {domownicyLista.map((osoba) => {
              const avatarColor = pobierzKolorAwatara(osoba.id_uzytkownika);
              const initial = (osoba.login || 'U').substring(0, 1).toUpperCase();
              return (
                <View key={osoba.id_uzytkownika} style={styles.memberTile}>
                  <View style={styles.memberTileLeft}>
                    <View style={[styles.avatarCircle, { backgroundColor: avatarColor }]}>
                      <Text style={styles.avatarText}>{initial}</Text>
                    </View>
                    <View>
                      <Text style={styles.memberName}>{osoba.login}</Text>
                      <Text style={styles.memberCount}>{osoba.wykonane} razy</Text>
                    </View>
                  </View>
                  <Text style={styles.memberPercent}>{osoba.procent}%</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* KARTY POSZCZEGÓLNYCH ZADAŃ ROTACYJNYCH */}
        {zadaniaStat.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.emptyText}>Brak zadań rotacyjnych w wybranym okresie.</Text>
          </View>
        ) : (
          zadaniaStat.map((zad, idx) => {
            const kolor = mapaPoNazwie[zad.nazwa_zadania] || PALETA_KOLOROW[idx % PALETA_KOLOROW.length];
            const uczestnicyLista = Array.isArray(zad.uczestnicy) ? zad.uczestnicy : [];
            return (
              <View key={zad.nazwa_zadania} style={styles.card}>
                <View style={styles.taskCardHeader}>
                  <View style={[styles.taskColorBox, { backgroundColor: kolor }]} />
                  <View>
                    <Text style={styles.taskTitle}>{zad.nazwa_zadania}</Text>
                    <Text style={styles.taskCount}>
                      Wykonano: <Text style={{ fontWeight: '800', color: '#111827' }}>{zad.wykonano_lacznie} razy</Text>
                    </Text>
                  </View>
                </View>

                <View style={styles.membersGrid}>
                  {uczestnicyLista.map((u) => {
                    const avatarColor = pobierzKolorAwatara(u.id_uzytkownika);
                    const initial = (u.login || 'U').substring(0, 1).toUpperCase();
                    return (
                      <View key={u.id_uzytkownika} style={styles.memberTile}>
                        <View style={styles.memberTileLeft}>
                          <View style={[styles.avatarCircle, { backgroundColor: avatarColor }]}>
                            <Text style={styles.avatarText}>{initial}</Text>
                          </View>
                          <Text style={styles.memberName}>{u.login}</Text>
                        </View>
                        <View style={styles.taskMemberRight}>
                          <Text style={styles.memberPercent}>{u.procent}%</Text>
                          <Text style={styles.memberSubCount}> ({u.wykonane})</Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* MODAL WYBORU ROKU I MIESIĄCA (OD DATY ZAŁOŻENIA RODZINY DO DZIŚ) */}
      <Modal
        visible={pokazPickerMiesiecy}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setPokazPickerMiesiecy(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Wybierz miesiąc i rok</Text>

            {/* PRZEŁĄCZNIK ROKU */}
            <View style={styles.yearRow}>
              <TouchableOpacity
                disabled={wybranyRokWModalu <= dataZalozenia.rok}
                onPress={() => zmienRokWSelektorze(-1)}
                style={[styles.yearArrowBtn, wybranyRokWModalu <= dataZalozenia.rok && styles.yearArrowDisabled]}
              >
                <Text style={styles.yearArrowText}>◀</Text>
              </TouchableOpacity>
              <Text style={styles.yearLabel}>{wybranyRokWModalu}</Text>
              <TouchableOpacity
                disabled={wybranyRokWModalu >= biezacyRok}
                onPress={() => zmienRokWSelektorze(1)}
                style={[styles.yearArrowBtn, wybranyRokWModalu >= biezacyRok && styles.yearArrowDisabled]}
              >
                <Text style={styles.yearArrowText}>▶</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 280 }}>
              {miesiaceWRoku.map((m) => {
                const label = `${NAZWY_MIESIECY[(m.miesiac - 1) % 12]} ${m.rok}`;
                const isSelected =
                  okres === 'miesiac' &&
                  wybranyMiesiac?.rok === m.rok &&
                  wybranyMiesiac?.miesiac === m.miesiac;
                return (
                  <TouchableOpacity
                    key={`${m.rok}-${m.miesiac}`}
                    style={[styles.monthOption, isSelected && styles.monthOptionActive]}
                    onPress={() => {
                      setPokazPickerMiesiecy(false);
                      wybierzOkres('miesiac', m);
                    }}
                  >
                    <Text style={[styles.monthOptionText, isSelected && { color: '#ffffff' }]}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => setPokazPickerMiesiecy(false)}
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
  body: { alignItems: 'center', paddingVertical: 20, paddingHorizontal: 14, paddingBottom: 50 },
  topHeaderRow: {
    width: '100%',
    maxWidth: 920,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 18,
  },
  screenTitle: { fontSize: 30, fontWeight: '800', color: '#ffffff', fontFamily: 'common font' },
  periodPill: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 4,
    gap: 4,
    borderWidth: 1.5,
    borderColor: '#5a82e0',
  },
  periodBtn: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 10 },
  periodBtnActive: { backgroundColor: '#4b72d6' },
  periodBtnText: { fontSize: 13, fontWeight: '700', color: '#374151', fontFamily: 'common font' },
  periodBtnTextActive: { color: '#ffffff' },
  card: {
    width: '100%',
    maxWidth: 920,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
    borderWidth: 2,
    borderColor: '#5a82e0',
    shadowColor: '#1e3a8a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  summaryTitleLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  homeIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#f1f5fd',
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeIconText: { fontSize: 20 },
  summaryOverline: { fontSize: 11, fontWeight: '700', color: '#4b72d6', letterSpacing: 0.5, fontFamily: 'common font' },
  summaryTitle: { fontSize: 19, fontWeight: '800', color: '#111827', fontFamily: 'common font' },
  summaryTotalRight: { alignItems: 'flex-end' },
  totalLabel: { fontSize: 12, color: '#6b7280', fontFamily: 'common font' },
  totalNumber: { fontSize: 22, fontWeight: '800', color: '#111827', fontFamily: 'common font' },
  barLabel: { fontSize: 12, color: '#6b7280', fontWeight: '600', marginBottom: 6, fontFamily: 'common font' },
  multiBar: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 999,
    overflow: 'hidden',
    gap: 2,
    marginBottom: 16,
  },
  barSegment: { height: '100%', borderRadius: 999 },
  membersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  memberTile: {
    width: '31.8%',
    minWidth: 190,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f1f5fd',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  memberTileLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatarCircle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  memberName: { fontSize: 15, fontWeight: '700', color: '#111827', fontFamily: 'common font' },
  memberCount: { fontSize: 12, color: '#6b7280', fontFamily: 'common font' },
  memberPercent: { fontSize: 16, fontWeight: '800', color: '#111827', fontFamily: 'common font' },
  taskMemberRight: { flexDirection: 'row', alignItems: 'baseline' },
  memberSubCount: { fontSize: 12, color: '#6b7280', fontFamily: 'common font' },
  taskCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingBottom: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  taskColorBox: { width: 42, height: 42, borderRadius: 12 },
  taskTitle: { fontSize: 18, fontWeight: '800', color: '#111827', fontFamily: 'common font' },
  taskCount: { fontSize: 13, color: '#6b7280', marginTop: 2, fontFamily: 'common font' },
  emptyText: { fontSize: 14, color: '#64748b', textAlign: 'center', paddingVertical: 10, fontFamily: 'common font' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalBox: {
    width: '90%',
    maxWidth: 380,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
  },
  modalTitle: { fontSize: 19, fontWeight: '800', color: '#111827', textAlign: 'center', marginBottom: 12, fontFamily: 'common font' },
  yearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f1f5fd',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginBottom: 12,
  },
  yearArrowBtn: { paddingHorizontal: 10, paddingVertical: 4 },
  yearArrowDisabled: { opacity: 0.25 },
  yearArrowText: { fontSize: 18, fontWeight: '800', color: '#4b72d6' },
  yearLabel: { fontSize: 18, fontWeight: '800', color: '#111827', fontFamily: 'common font' },
  monthOption: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#f1f5fd',
    marginBottom: 8,
    alignItems: 'center',
  },
  monthOptionActive: { backgroundColor: '#4b72d6' },
  monthOptionText: { fontSize: 15, fontWeight: '700', color: '#1e293b', fontFamily: 'common font' },
  closeBtn: {
    marginTop: 10,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
  },
  closeBtnText: { fontSize: 14, fontWeight: '700', color: '#1e293b', fontFamily: 'common font' },
});
