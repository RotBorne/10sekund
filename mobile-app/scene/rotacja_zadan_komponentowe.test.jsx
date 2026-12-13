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

// Komponent podglądu cotygodniowej rotacji w grafiku
function GrafikRotacjiTygodniowej({ nazwaZadania = 'ODKURZANIE', uczestnicy = [] }) {
  const [numerTygodnia, setNumerTygodnia] = useState(0);

  if (!Array.isArray(uczestnicy) || uczestnicy.length === 0) {
    return (
      <View>
        <Text>Brak uczestników rotacji!</Text>
      </View>
    );
  }

  const aktywnyUzytkownik = uczestnicy[numerTygodnia % uczestnicy.length];

  return (
    <View>
      <Text>Tydzień: {numerTygodnia + 1}</Text>
      <Text>Zadanie: {nazwaZadania}</Text>
      <Text>Przypisany: {aktywnyUzytkownik.login}</Text>
      <TouchableOpacity onPress={() => setNumerTygodnia((prev) => prev + 1)}>
        <Text>Następny tydzień</Text>
      </TouchableOpacity>
    </View>
  );
}

describe('5. Cotygodniowa rotacja obowiązków — test komponentowy', () => {
  it('po przejściu na kolejny tydzień przesuwa przydział zadania na kolejnego użytkownika', () => {
    const uczestnicy = [
      { id_uzytkownika: 1, login: 'Q' },
      { id_uzytkownika: 2, login: 'Marek' },
    ];

    render(<GrafikRotacjiTygodniowej nazwaZadania="ODKURZANIE" uczestnicy={uczestnicy} />);

    expect(screen.getByText('Tydzień: 1')).toBeTruthy();
    expect(screen.getByText('Przypisany: Q')).toBeTruthy();

    fireEvent.click(screen.getByText('Następny tydzień'));
    expect(screen.getByText('Tydzień: 2')).toBeTruthy();
    expect(screen.getByText('Przypisany: Marek')).toBeTruthy();

    fireEvent.click(screen.getByText('Następny tydzień'));
    expect(screen.getByText('Tydzień: 3')).toBeTruthy();
    expect(screen.getByText('Przypisany: Q')).toBeTruthy();
  });

  it('wyświetla komunikat, gdy lista uczestników rotacji jest pusta', () => {
    render(<GrafikRotacjiTygodniowej nazwaZadania="ODKURZANIE" uczestnicy={[]} />);

    expect(screen.getByText('Brak uczestników rotacji!')).toBeTruthy();
  });
});