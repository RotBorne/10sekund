import { createContext } from 'react';

export const ValueContext = createContext({
  valueTyp: null,
  setvalueTyp: () => {},
  valueRola_W: 'Brak danych',
  setvalueRola_W: () => {},
  valueRola_R: 'Brak danych',
  setvalueRola_R: () => {},
});