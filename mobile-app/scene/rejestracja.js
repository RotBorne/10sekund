import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, TextInput, ScrollView, Platform } from 'react-native';
import { useFonts } from 'expo-font';

const API_URL = Platform.OS === 'web'
  ? 'http://localhost:5000/api/rejestracja'
  : 'http://10.0.2.2:5000/api/rejestracja';

export default function Rejestracja({ navigation }) {
  const [login, setLogin] = useState('');
  const [haslo, setHaslo] = useState('');
  const [powtorz, setPowtorz] = useState('');
  const [komunikat, setKomunikat] = useState('');
  const [typ, setTyp] = useState('error');

  const warRej = async () => {
    if (haslo === '' || powtorz === '') {
      setKomunikat('Wprowadź hasło!');
      setTyp('error');
      return;
    }
    if (haslo !== powtorz) {
      setKomunikat('Hasła muszą być identyczne!');
      setTyp('error');
      return;
    }
    if (login === '') {
      setKomunikat('Podaj login!');
      setTyp('error');
      return;
    }

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          login: login,
          haslo: haslo,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setKomunikat(data.error || 'Błąd podczas rejestracji');
        setTyp('error');
      } else {
        setKomunikat('Twoje dane zostały dodane do bazy!');
        setTyp('poprawny');

        setTimeout(() => {
          navigation.navigate('Logowanie');
        }, 1500);
      }
    } catch (err) {
      console.error('Błąd połączenia:', err);
      setKomunikat('Błąd połączenia z serwerem!');
      setTyp('error');
    }
  };

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.topHeader}>
        <Text style={styles.brandLogo}>Co Kto?</Text>
      </View>

      <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.body}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Rejestracja</Text>

          <Text style={styles.label}>Login:</Text>
          <TextInput
            style={styles.inputText}
            placeholder="podaj login"
            placeholderTextColor="#9ca3af"
            value={login}
            onChangeText={(val) => setLogin(val)}
            autoCapitalize="none"
          />

          <Text style={styles.label}>Hasło:</Text>
          <TextInput
            style={styles.inputText}
            placeholder="podaj hasło"
            placeholderTextColor="#9ca3af"
            secureTextEntry={true}
            value={haslo}
            onChangeText={(val) => setHaslo(val)}
          />

          <Text style={styles.label}>Powtórz hasło:</Text>
          <TextInput
            style={styles.inputText}
            placeholder="powtórz hasło"
            placeholderTextColor="#9ca3af"
            secureTextEntry={true}
            value={powtorz}
            onChangeText={(val) => setPowtorz(val)}
          />

          {komunikat !== '' && (
            <Text style={typ === 'error' ? styles.error : styles.komunikaty}>
              {komunikat}
            </Text>
          )}

          <TouchableOpacity style={styles.primaryBtn} onPress={warRej}>
            <Text style={styles.primaryBtnText}>Zarejestruj</Text>
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <Text style={styles.subText}>Masz Konto?</Text>
          </View>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.secondaryBtnText}>Zaloguj się</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#89a8e6',
  },
  topHeader: {
    width: '100%',
    backgroundColor: '#ffffff',
    paddingTop: 38,
    paddingBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 4,
  },
  brandLogo: {
    fontSize: 28,
    fontWeight: '800',
    color: '#4b72d6',
    fontFamily: 'common font',
  },
  bodyScroll: {
    flex: 1,
    backgroundColor: '#89a8e6',
  },
  body: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 30,
    paddingHorizontal: 16,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 26,
    shadowColor: '#1e3a8a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 6,
  },
  cardTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#111827',
    fontFamily: 'common font',
    textAlign: 'center',
    marginBottom: 18,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    color: '#374151',
    fontFamily: 'common font',
    marginTop: 10,
    marginBottom: 5,
  },
  inputText: {
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    fontSize: 17,
    color: '#111827',
    fontFamily: 'common font',
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  primaryBtn: {
    backgroundColor: '#4b72d6',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 22,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '800',
    fontFamily: 'common font',
  },
  dividerRow: {
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 10,
  },
  subText: {
    fontSize: 14,
    color: '#6b7280',
    fontFamily: 'common font',
  },
  secondaryBtn: {
    backgroundColor: '#f1f5fd',
    borderWidth: 1.5,
    borderColor: '#4b72d6',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#4b72d6',
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'common font',
  },
  error: {
    fontSize: 14,
    color: '#ef4444',
    fontFamily: 'common font',
    textAlign: 'center',
    marginTop: 12,
    fontWeight: '600',
  },
  komunikaty: {
    fontSize: 14,
    color: '#025e07',
    fontFamily: 'common font',
    textAlign: 'center',
    marginTop: 12,
    fontWeight: '600',
  },
});
