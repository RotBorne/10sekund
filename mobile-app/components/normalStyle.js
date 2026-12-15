import { StyleSheet } from 'react-native';
export const styles = StyleSheet.create({
//podstawowy kontener
container: {
    flex: 1,
    backgroundColor: '#ffcca838',
    minHeight: 800,
  },
//nagłówek z nazwa aplikacji
  header:{
    width: '100%',
    flexDirection: 'row',
    backgroundColor: '#774c36e0',
    alignItems: 'center', 
    justifyContent:'space-between',
    padding: 10,
  },
//główna część
    body:{
    flex: 1,
    width:'100%',
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
//normalny tekst
  normalText:{    
    fontSize: 25,
    color: 'black',
    fontFamily: 'common font',
    fontWeight:'400',
    alignSelf: 'flex-start',
    padding: 5,
    marginLeft:20,
  },
//nazwa aplikacji
  whiteHeaderText:{
    width: '100%',
    fontWeight: 'bold',
    fontSize: 40,
    color: 'white',
    fontFamily: 'common font',
    textAlign: 'center',
  },
//nagłówek konkretnej sceny
  blackHeaderText:{
    width: '100%',
    fontWeight: '600',
    fontSize: 30,
    marginVertical: 5,
    color: 'black',
    fontFamily: 'common font',
    textAlign: 'center',
  },
//klasyczny przycisk
  button:{
    backgroundColor: '#3a0e00bb',
    alignItems: 'center',
    justifyContent: 'center',
    margin: 10,
    shadowColor: 'black',
    shadowOffset: {width: 2, height: 2},
    shadowOpacity: 0.5,
    shadowRadius: 3,
    borderWidth:2,
    borderColor:'#4b110065',
    borderRadius: 15,
    elevation:10,
  },
//text w przycisku
  buttonText:{
    fontSize: 25,
    color: '#dfdfdf',
    textShadowColor: 'black',
    textShadowRadius: 3,
    textShadowOffset:{width: 1, height: 1},
    fontFamily: 'common font',
    fontWeight:'500',
    padding:5,
    textAlign: 'center',
    elevation:2,
  },
//ramka do wpisywania tekstu
  inputText:{
    fontSize: 25,
    color: '#5a5a5ad8',
    fontFamily: 'common font',
    textAlign: 'center',
    fontWeight:'500',
    paddingTop: 5,
    paddingBottom: 5,
    borderWidth: 2,
    borderColor: '#313131',
    borderRadius:5,
    margin:5,
  },
//komunikat błędu
  error: {
    fontSize: 15,
    color: 'red',
    fontFamily: 'common font',
    fontWeight:'500',
    textAlign: 'center',
    margin:5,
  },
//komunikat sukcesu
  success:{
    fontSize: 15,
    color: 'green',
    fontFamily: 'common font',
    fontWeight:'500',
    textAlign: 'center',
    margin:5,
  },
//przycisk rozwijający pasek boczny
  sidebarButton:{
    width: 50,
    height: 50,
    backgroundColor: '#3a0e00bb',
    shadowColor: 'black',
    shadowOffset: {width: 1, height: 1},
    shadowOpacity: 0.2,
    shadowRadius: 2,
    borderRadius: 5,
  },
//tekst na przycisku paska bocznego
  sidebarText:{
    fontSize: 30,
    fontWeight: 'bold',
    textAlign: 'center',
  },
//ramka np. na ekran logowania
  panel:{    
    padding:5,
    borderWidth: 1,
    backgroundColor: '#ffc9a249',
    borderColor: '#494949be',
    borderRadius:5,
    margin:5,
  },
  checkBox:{
    alignSelf: 'center',
  },
});