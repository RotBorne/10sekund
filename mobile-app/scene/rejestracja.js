//import bibliotek
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View,
  TouchableOpacity, 
  TextInput, 
  ScrollView, 
  Platform } from 'react-native';
import { useFonts } from 'expo-font';

//import komponentów
import {styles} from '../components/normalStyle';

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
    <ScrollView style={{ flex: 1 }}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.whiteHeaderText}>Co? Kto?</Text>
        </View>
        <View style={styles.body}>
            <Text style={styles.blackHeaderText}>Rejestracja</Text>
        <View style={localStyles.panel}>
            <Text style={styles.normalText}>Login:</Text>
            <TextInput
              style={styles.inputText}
              placeholder="podaj login"
              value={login}
              onChangeText={(val) => setLogin(val)}
            />

            <Text style={styles.normalText}>Hasło:</Text>
            <TextInput
              style={styles.inputText}
              placeholder="podaj hasło"
              secureTextEntry={true}
              value={haslo}
              onChangeText={(val) => setHaslo(val)}
            />

            <Text style={styles.normalText}>Powtórz hasło:</Text>
            <TextInput
              style={styles.inputText}
              placeholder="powtórz hasło"
              secureTextEntry={true}
              value={powtorz}
              onChangeText={(val) => setPowtorz(val)}
            />

            <TouchableOpacity style={styles.button} onPress={warRej}>
              <Text style={styles.buttonText}>Zarejestruj</Text>
            </TouchableOpacity>

            {komunikat !== '' && (
              <Text style={typ === 'error' ? styles.error : styles.success}>
                {komunikat}
              </Text>
            )}
            </View>
            <Text style={localStyles.Text}>Masz Konto?</Text>
            <TouchableOpacity style={styles.button} onPress={() => navigation.goBack()}>
              <Text style={styles.buttonText}>Zaloguj się</Text>
            </TouchableOpacity>
          <StatusBar style="auto" />
        </View>
      </View>
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  panel:{    
    padding:5,
    borderWidth: 1,
    backgroundColor: '#ffc9a249',
    borderColor: '#494949be',
    borderRadius:5,
    margin:5,
  },
  Text:{    
    fontSize: 18,
    color: 'black',
    fontFamily: 'common font',
    fontWeight:'450',
    paddingTop: 15,
  },
});