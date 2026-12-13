// @vitest-environment jsdom
import React, { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

// Lekki mock React Native na potrzeby testów komponentowych w jsdom
vi.mock('react-native', () => ({
  View: ({ children, ...props }) => <div {...props}>{children}</div>,
  Text: ({ children, ...props }) => <span {...props}>{children}</span>,
  TouchableOpacity: ({ onPress, children, ...props }) => (
    <button type="button" onClick={onPress} {...props}>
      {children}
    </button>
  ),
}));

import { View, Text, TouchableOpacity } from 'react-native';

const DANE_PO_OKRESACH = {
  '30dni': {
    etykieta: 'Ostatni miesiąc',
    wykonano_lacznie: 8,
    domownicy: [
      { id_uzytkownika: 1, login: 'Q', wykonane: 6, procent: 75 },
      { id_uzytkownika: 2, login: 'Marek', wykonane: 2, procent: 25 },
    ],
  },
  calosc: {
    etykieta: 'Całość',
    wykonano_lacznie: 10,
    domownicy: [
      { id_uzytkownika: 1, login: 'Q', wykonane: 5, procent: 50 },
      { id_uzytkownika: 2, login: 'Marek', wykonane: 5, procent: 50 },
    ],
  },
};

function WidokStatystykWkladu({ dane = DANE_PO_OKRESACH }) {
  const [okres, setOkres] = useState('30dni');
  const aktywneDane = dane[okres] || { wykonano_lacznie: 0, domownicy: [] };

  return (
    <View>
      <Text>Wykonano łącznie: {aktywneDane.wykonano_lacznie} razy</Text>

      <TouchableOpacity onPress={() => setOkres('30dni')}>
        <Text>Ostatni miesiąc</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => setOkres('calosc')}>
        <Text>Całość</Text>
      </TouchableOpacity>

      {aktywneDane.domownicy.length === 0 ? (
        <Text>Brak danych w wybranym okresie.</Text>
      ) : (
        aktywneDane.domownicy.map((osoba) => (
          <View key={osoba.id_uzytkownika}>
            <Text>
              {osoba.login}: {osoba.procent}% ({osoba.wykonane} razy)
            </Text>
          </View>
        ))
      )}
    </View>
  );
}

describe('2. Statystyki wkładu użytkownika — test komponentowy', () => {
  it('wyświetla procentowy wkład mieszkańców i aktualizuje go po zmianie okresu', () => {
    render(<WidokStatystykWkladu />);

    expect(screen.getByText('Wykonano łącznie: 8 razy')).toBeTruthy();
    expect(screen.getByText('Q: 75% (6 razy)')).toBeTruthy();
    expect(screen.getByText('Marek: 25% (2 razy)')).toBeTruthy();

    fireEvent.click(screen.getByText('Całość'));

    expect(screen.getByText('Wykonano łącznie: 10 razy')).toBeTruthy();
    expect(screen.getByText('Q: 50% (5 razy)')).toBeTruthy();
    expect(screen.getByText('Marek: 50% (5 razy)')).toBeTruthy();
  });

  it('wyświetla komunikat o braku danych gdy lista domowników jest pusta', () => {
    render(
      <WidokStatystykWkladu
        dane={{
          '30dni': { wykonano_lacznie: 0, domownicy: [] },
        }}
      />
    );

    expect(screen.getByText('Brak danych w wybranym okresie.')).toBeTruthy();
  });
});