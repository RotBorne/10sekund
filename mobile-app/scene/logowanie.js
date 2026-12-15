//import bibliotek
import { StatusBar } from 'expo-status-bar';
import React, {useState} from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  TextInput, 
  Platform, 
  ScrollView } from 'react-native';
import { useFonts } from 'expo-font';

//import scen i komponentów
import { setSessionUser } from '../components/session';
import {styles} from '../components/normalStyle';

const API_URL = Platform.OS === 'web' 
  ? 'http://localhost:5000/api/logowanie' 
  : 'http://10.0.2.2:5000/api/logowanie';

export default function Logowanie({navigation}) {
  const [login, setLogin] = useState('');
  const [haslo, setHaslo] = useState('');
  const [komunikat, setKomunikat] = useState('');

  const handleLogin = async () => {
    if (login === '' || haslo === '') {
      setKomunikat('Wpisz login i hasło!');
      return;
    }

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          login: login,
          haslo: haslo,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        // Serwer zwrócił błąd (np. status 400 lub 404)
        setKomunikat(data.error);
      } else {
        // Logowanie udane!
        setKomunikat('');
        setSessionUser(data.user);

        // Jeśli użytkownik należy już do rodziny, kierujemy go bezpośrednio do Profilu
        if (data.user?.kod_rodziny) {
          navigation.navigate('Profil', { user: data.user });
        } else {
          navigation.navigate('Nowa rodzina', { user: data.user });
        }
      }
    } catch (err) {
      console.error(err);
      setKomunikat('Błąd połączenia z serwerem!');
    }
  };

  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }

  return ( 
    <ScrollView>   
    <View style={styles.container}>
      <View style={styles.header}>
      <Text style={styles.whiteHeaderText}>Co? Kto?</Text>
      </View>
    <View style={styles.body}>
      <Text style={styles.blackHeaderText}>Logowanie</Text>
      <View style={styles.panel}>
      <Text style={styles.normalText}>Login: </Text>
      <TextInput style={styles.inputText} placeholder="podaj login" value={login} onChangeText={(val) => setLogin(val)} />
      <Text style={styles.normalText}>Hasło: </Text>
      <TextInput style={styles.inputText} placeholder="podaj hasło" secureTextEntry={true} value={haslo} onChangeText={(val) => setHaslo(val)} />

      <TouchableOpacity style={styles.button} onPress={handleLogin}>
        <Text style={styles.buttonText}> Zaloguj się </Text>
      </TouchableOpacity>
      

      {komunikat !== '' && (
        <Text style={styles.error}>{komunikat}</Text>
      )}
      </View>
      <Text style={localStyles.Text}> Nie masz konta? </Text>
      <TouchableOpacity style={styles.button} onPress={() => navigation.navigate('Rejestracja')}>
        <Text style={styles.buttonText}> Zarejestruj się </Text>
      </TouchableOpacity>

      <StatusBar style="auto" />
    </View>
    </View>
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  Text:{    
    fontSize: 18,
    color: 'black',
    fontFamily: 'common font',
    fontWeight:'450',
    paddingTop: 15,
  },
});
