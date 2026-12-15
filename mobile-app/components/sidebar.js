import { StyleSheet, Text, View,  TouchableOpacity} from 'react-native';
import { useFonts } from 'expo-font';
import { getSessionUser } from './session';
import {styles} from './normalStyle';

export default function Sidebar({navigation, onClose}) {
  const [fontsLoaded] = useFonts({
    'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
  });

  if (!fontsLoaded) {
    return <Text>błąd przy ładowaniu czcionki</Text>;
  }
  const closesidebar = (screen) =>{
    if(onClose) onClose();
    const currentUser = getSessionUser();
    navigation.navigate(screen, { user: currentUser });
  };
  return ( 
    <View style={localStyles.conteiner}>
    <View style={localStyles.sidebar}>
        <TouchableOpacity style={[{width: '90%'}, styles.button]}>
            <Text style={styles.buttonText} onPress={() => closesidebar('Profil')}> profil </Text>
        </TouchableOpacity>
        <TouchableOpacity style={[{width: '90%'}, styles.button]}>
            <Text style={styles.buttonText} onPress={() => closesidebar('Zadania')}> zadania </Text>
        </TouchableOpacity>
        <TouchableOpacity style={[{width: '90%'}, styles.button]}>
            <Text style={styles.buttonText} onPress={() => closesidebar('Kalendarz')}> kalendarz </Text>
        </TouchableOpacity>
        <TouchableOpacity style={[{width: '90%'}, styles.button]}>
            <Text style={styles.buttonText} onPress={() => closesidebar('ListaZakupow')}> lista zakupów </Text>
        </TouchableOpacity>
        <TouchableOpacity style={[{width: '90%'}, styles.button]}>
            <Text style={styles.buttonText} onPress={() => closesidebar('Statystyki')}> statystyki </Text>
        </TouchableOpacity>
        <TouchableOpacity style={[{width: '90%'}, styles.button]}>
            <Text style={styles.buttonText} onPress={() => closesidebar('Ustawienia')}> ustawienia </Text>
        </TouchableOpacity>
    </View>
      <TouchableOpacity style={localStyles.tlo} activeOpacity={1} onPress={onClose}/> 
    </View>
  );
}
const localStyles = StyleSheet.create({
  conteiner:{
    position:'absolute',
    flexDirection: 'row',
    zIndex: 999,
    top:0,
    left: 0,
    right: 0,
    bottom:0,
  },
  sidebar:{
    width: '60%',
    height: '100%',
    backgroundColor: '#b1795d',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tlo:{
    backgroundColor: '#2b2a2a9a',
    flex:1,
    height: '100%',
  },
});