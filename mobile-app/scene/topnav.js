import { StyleSheet, Text, View, TouchableOpacity, ScrollView } from 'react-native';
import { useFonts } from 'expo-font';
import { getSessionUser } from './session';

const ZAKLADKI = [
  { screen: 'Profil', label: 'twoja lista' },
  { screen: 'Kalendarz', label: 'kalendarz' },
  { screen: 'Zadania', label: 'zadania' },
  { screen: 'ListaZakupow', label: 'lista zakupów' },
  { screen: 'Statystyki', label: 'statystyki' },
  { screen: 'Ustawienia', label: 'ustawienia' },
];

export default function TopNav({ navigation, activeScreen }) {
  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  const przejdzDo = (screen) => {
    const currentUser = getSessionUser();
    navigation.navigate(screen, { user: currentUser });
  };

  return (
    <View style={styles.navbar}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsPill}
        style={styles.tabsScroll}
      >
        {ZAKLADKI.map((tab) => {
          const isActive = activeScreen === tab.screen;
          return (
            <TouchableOpacity
              key={tab.screen}
              style={[styles.tabButton, isActive && styles.tabButtonActive]}
              onPress={() => przejdzDo(tab.screen)}
            >
              <Text
                style={[
                  styles.tabText,
                  fontsLoaded && { fontFamily: 'common font' },
                  isActive && styles.tabTextActive,
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      <Text style={[styles.brandLogo, fontsLoaded && { fontFamily: 'common font' }]}>
        Co Kto?
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  navbar: {
    width: '100%',
    backgroundColor: '#ffffff',
    paddingTop: 34,
    paddingBottom: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 4,
    zIndex: 50,
  },
  tabsScroll: {
    flex: 1,
    marginRight: 10,
  },
  tabsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5fd',
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  tabButton: {
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: 999,
  },
  tabButtonActive: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#4b72d6',
    shadowColor: '#4b72d6',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
    textTransform: 'uppercase',
  },
  tabTextActive: {
    color: '#111827',
  },
  brandLogo: {
    fontSize: 22,
    fontWeight: '800',
    color: '#4b72d6',
  },
});
