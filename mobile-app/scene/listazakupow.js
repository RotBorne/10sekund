import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, ScrollView } from 'react-native';
import { useFonts } from 'expo-font';
import TopNav from './topnav';

export default function ListaZakupow({ navigation }) {
  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });
  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }
  return (
    <View style={styles.container}>
      <TopNav navigation={navigation} activeScreen="ListaZakupow" />
      <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.body}>
        <Text style={styles.whiteHeaderText}>Lista Zakupów</Text>
      </ScrollView>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#89a8e6' },
  bodyScroll: { flex: 1, backgroundColor: '#89a8e6' },
  body: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 16 },
  whiteHeaderText: {
    fontWeight: '800',
    fontSize: 30,
    color: '#ffffff',
    fontFamily: 'common font',
  },
});
