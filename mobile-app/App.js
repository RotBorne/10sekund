import React, {useState} from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { ValueContext } from './context/typ';
import Rejestracja from './scene/rejestracja';
import Logowanie from './scene/logowanie';
import Nowarodzina from './scene/nowarodzina';
import Profil from './scene/profil';
import Zadania from './scene/zadania';
import ListaZakupow from './scene/listazakupow';
import Statystyki from './scene/statystyki';
import Ustawienia from './scene/ustawienia';
import Sidebar from './scene/sidebar';
import Kalendarz from './scene/kalendarz';
import Harmonogram from './scene/harmonogram';

const Stack=createNativeStackNavigator();

export default function App() {
//wszytskie zmienne globalne (dla całej aplikacji - definicje)
const [valueTyp, setvalueTyp] = useState('Brak danych');
const [valueRola_W, setvalueRola_W] = useState('Brak danych');
const [valueRola_R, setvalueRola_R] = useState('Brak danych');
  return (
    <ValueContext.Provider 
    value={{
      valueTyp, setvalueTyp,
      valueRola_W, setvalueRola_W,
      valueRola_R, setvalueRola_R
    }}
    >
    <NavigationContainer> 
      <Stack.Navigator initialRouteName="Logowanie" screenOptions={{headerShown: false}}>
        <Stack.Screen 
        name="Logowanie"
        component={Logowanie}
        />
        <Stack.Screen 
        name="Rejestracja"
        component={Rejestracja}
        />
        <Stack.Screen 
        name="Nowa rodzina"
        component={Nowarodzina}
        />
        <Stack.Screen 
        name="Profil"
        component={Profil}
        />
        <Stack.Screen 
        name="Zadania"
        component={Zadania}
        />
        <Stack.Screen 
        name="ListaZakupow"
        component={ListaZakupow}
        />
        <Stack.Screen 
        name="Statystyki"
        component={Statystyki}
        />
        <Stack.Screen 
        name="Ustawienia"
        component={Ustawienia}
        />
        <Stack.Screen 
        name="Sidebar"
        component={Sidebar}
        />
        <Stack.Screen 
        name="Kalendarz"
        component={Kalendarz}
        />
        <Stack.Screen 
        name="Harmonogram"
        component={Harmonogram}
        />
      </Stack.Navigator>    
    </NavigationContainer>
    </ValueContext.Provider>
  );
}