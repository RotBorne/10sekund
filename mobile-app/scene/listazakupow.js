//import bibliotek
import { StatusBar } from 'expo-status-bar';
import { 
  StyleSheet, 
  Text, 
  View,
  TouchableOpacity,
  ScrollView } from 'react-native';
import { useFonts } from 'expo-font';
import {useState} from 'react';

//import scen i komponentów
import Sidebar from '../components/sidebar';
import {styles} from '../components/normalStyle';

export default function ListaZakupow({navigation}) {
  const [ifopen,setifopen] = useState(false);
  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });
  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }
 return (
    <ScrollView>
      <View style={styles.container}>
        <View style={[styles.header, {flexDirection:'row'}]}>
          <TouchableOpacity style={[styles.sidebarButton, {alignContent: 'center'}]} onPress={() => setifopen(true)}>
            <Text style={styles.sidebarText}>...</Text>
          </TouchableOpacity>
          <Text style={styles.whiteHeaderText}> Co Kto?</Text>
        </View>

        <View style={styles.body}>
          <Text style={styles.blackHeaderText}>ListaZakupow</Text>
          
        </View>
      </View>

      {ifopen ? <Sidebar navigation={navigation} onClose={() => setifopen(false)} /> : null}
      <StatusBar style="auto" />
    </ScrollView>
  );
}

const localStyles = StyleSheet.create({
  Text:{
    fontSize: 30,
    fontWeight: 'bold',
    textAlign: 'center',
  },
});