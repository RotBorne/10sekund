//import bibliotek
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, 
  Text, 
  View,
  TouchableOpacity,
  ScrollView } from 'react-native';
import { useFonts } from 'expo-font';
import { useContext, useState } from 'react';
import { ValueContext } from '../context/typ';

//import scen i komponentow
import Sidebar from "../components/sidebar";
import {styles} from '../components/normalStyle.js';

export default function ListaZakupow({navigation}) {
  const [ifopen,setifopen] = useState(false);
  
  const {
      valueTyp, setvalueTyp,
      valueRola_W, setvalueRola_W,
      valueRola_R, setvalueRola_R
    }=useContext(ValueContext);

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
        <TouchableOpacity style={styles.sidebarButton} onPress={()=>setifopen(true)}>
    <Text style={styles.sidebarText}>...</Text>
    </TouchableOpacity>
      <Text style={styles.whiteHeaderText}> Co Kto?</Text>
      </View> 
    <View style={styles.body}>
      <Text style={styles.blackHeaderText}>Ustawienia</Text>
      <Text style={styles.normalText}>
        Typ rodziny: {valueTyp}
      </Text>
      <Text style={styles.normalText}>
        Twoja rola: {valueTyp==='rodzina'?valueRola_R:valueRola_W}
      </Text>
    </View>    
    </View> 
      {ifopen ? <Sidebar navigation={navigation} onClose={() => setifopen(false)}/>:null}
      <StatusBar style="auto" />     
    </ScrollView>
    
  );
}

const localStyles = StyleSheet.create({
  
});