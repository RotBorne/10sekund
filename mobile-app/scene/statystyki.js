import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, ScrollView, Platform } from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useEffect } from 'react';
import TopNav from './topnav';
import { getSessionUser, setSessionUser } from './session';
import { pobierzKolorAwatara } from './kolory';

const API_URL = Platform.OS === 'web'
  ? 'http://localhost:5000'
  : 'http://10.0.2.2:5000';

export default function Statystyki({ navigation, route }) {
  const sessionUser = getSessionUser() || route?.params?.user;
  const userLogin = sessionUser?.login || route?.params?.login || '';
  const [idRodziny, setIdRodziny] = useState(sessionUser?.id_rodziny || null);
  const [podsumowanie, setPodsumowanie] = useState({ lacznie: 0, wykonane: 0, niewykonane: 0, procent: 0 });
  const [domownicy, setDomownicy] = useState([]);

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  const pobierzStatystyki = async () => {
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

    try {
      const res = await fetch(`${API_URL}/api/statystyki/${resolvedRodzinaId}`);
      const data = await res.json();
      if (res.ok) {
        setPodsumowanie(data.podsumowanie || { lacznie: 0, wykonane: 0, niewykonane: 0, procent: 0 });
        setDomownicy(Array.isArray(data.domownicy) ? data.domownicy : []);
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

  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }

  return (
    <View style={styles.container}>
      <TopNav navigation={navigation} activeScreen="Statystyki" />

      <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.body}>
        <Text style={styles.whiteHeaderText}>Statystyki</Text>

        {/* PODSUMOWANIE RODZINY */}
        <View style={styles.summaryCard}>
          <Text style={styles.cardHeading}>Podsumowanie rodziny</Text>
          <View style={styles.summaryRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{podsumowanie.lacznie}</Text>
              <Text style={styles.statLabel}>Wszystkie</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statValue, { color: '#16a34a' }]}>{podsumowanie.wykonane}</Text>
              <Text style={styles.statLabel}>Wykonane</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statValue, { color: '#ef4444' }]}>{podsumowanie.niewykonane}</Text>
              <Text style={styles.statLabel}>Oczekujące</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statValue, { color: '#4b72d6' }]}>{podsumowanie.procent}%</Text>
              <Text style={styles.statLabel}>Skuteczność</Text>
            </View>
          </View>
        </View>

        {/* STATYSTYKI PER DOMOWNIK */}
        <View style={styles.listWrap}>
          {domownicy.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>Brak danych statystycznych dla tej rodziny.</Text>
            </View>
          ) : (
            domownicy.map((osoba) => {
              const avatarColor = pobierzKolorAwatara(osoba.id_uzytkownika);
              const initials = (osoba.login || 'U').substring(0, 2).toUpperCase();
              return (
                <View key={osoba.id_uzytkownika} style={styles.memberCard}>
                  <View style={styles.memberTop}>
                    <View style={styles.memberIdentity}>
                      <View style={[styles.avatar, { backgroundColor: avatarColor }]}>
                        <Text style={styles.avatarText}>{initials}</Text>
                      </View>
                      <View>
                        <Text style={styles.memberName}>{osoba.login}</Text>
                        <Text style={styles.memberRole}>{osoba.typ_mieszkanca || 'domownik'}</Text>
                      </View>
                    </View>
                    <Text style={styles.memberPercent}>{osoba.procent}%</Text>
                  </View>

                  <View style={styles.progressBg}>
                    <View style={[styles.progressFill, { width: `${osoba.procent}%` }]} />
                  </View>

                  <View style={styles.memberCounts}>
                    <Text style={styles.countText}>Wykonane: {osoba.wykonane}</Text>
                    <Text style={styles.countText}>Oczekujące: {osoba.niewykonane}</Text>
                    <Text style={styles.countText}>Łącznie: {osoba.lacznie}</Text>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#89a8e6' },
  bodyScroll: { flex: 1, backgroundColor: '#89a8e6' },
  body: { alignItems: 'center', paddingVertical: 20, paddingHorizontal: 14, paddingBottom: 50 },
  whiteHeaderText: {
    fontWeight: '800',
    fontSize: 30,
    color: '#ffffff',
    fontFamily: 'common font',
    marginBottom: 16,
  },
  summaryCard: {
    width: '100%',
    maxWidth: 920,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
    shadowColor: '#1e3a8a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  cardHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    fontFamily: 'common font',
    marginBottom: 12,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  statBox: {
    flex: 1,
    backgroundColor: '#f1f5fd',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  statValue: { fontSize: 22, fontWeight: '800', color: '#111827', fontFamily: 'common font' },
  statLabel: { fontSize: 12, fontWeight: '600', color: '#64748b', marginTop: 2 },
  listWrap: { width: '100%', maxWidth: 920 },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
  },
  emptyText: { fontSize: 15, color: '#64748b', fontFamily: 'common font' },
  memberCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#1e3a8a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  memberTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  memberIdentity: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#ffffff', fontSize: 13, fontWeight: '800' },
  memberName: { fontSize: 17, fontWeight: '800', color: '#111827', fontFamily: 'common font' },
  memberRole: { fontSize: 12, color: '#6b7280', fontFamily: 'common font' },
  memberPercent: { fontSize: 20, fontWeight: '800', color: '#4b72d6', fontFamily: 'common font' },
  progressBg: {
    height: 10,
    backgroundColor: '#e2e8f0',
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressFill: { height: '100%', backgroundColor: '#4b72d6', borderRadius: 999 },
  memberCounts: { flexDirection: 'row', justifyContent: 'space-between' },
  countText: { fontSize: 13, color: '#475569', fontWeight: '600', fontFamily: 'common font' },
});
