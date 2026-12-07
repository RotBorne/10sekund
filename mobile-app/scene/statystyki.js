import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, ScrollView } from 'react-native';
import { useFonts } from 'expo-font';
import TopNav from './topnav';

export default function Statystyki({ navigation }) {
  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }

  return (
    <View style={styles.container}>
      <TopNav navigation={navigation} activeScreen="Statystyki" />

      <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.body}>
        <Text style={styles.whiteHeaderText}>Statystyki</Text>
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
});
