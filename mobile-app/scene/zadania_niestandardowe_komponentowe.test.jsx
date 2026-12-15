import React, { useState } from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

// Czyścimy DOM po każdym teście, żeby elementy nie zostawały w body
afterEach(() => {
  cleanup();
});

// Lekki mock RN, żeby odpalić komponent w jsdom bez całego natywnego środowiska
vi.mock('react-native', () => ({
  View: ({ children, ...props }) => <div {...props}>{children}</div>,
  Text: ({ children, ...props }) => <span {...props}>{children}</span>,
  TextInput: ({ value, onChangeText, placeholder, ...props }) => (
    <input
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChangeText?.(e.target.value)}
      {...props}
    />
  ),
  TouchableOpacity: ({ onPress, children, ...props }) => (
    <button type="button" onClick={onPress} {...props}>
      {children}
    </button>
  ),
}));

import { View, Text, TextInput, TouchableOpacity } from 'react-native';

// Lokalny formularz do testowania logiki UI (nazwa, wspólny kalendarz, komunikat błędu)
function FormularzNiestandardowegoZadania({ onDodaj, idUzytkownika, login }) {
  const [nazwa, setNazwa] = useState('');
  const [wspolnyKalendarz, setWspolnyKalendarz] = useState(false);
  const [blad, setBlad] = useState('');

  const handleSubmit = () => {
    if (!nazwa.trim()) {
      setBlad('Wpisz nazwę zadania!');
      return;
    }

    setBlad('');
    onDodaj({
      nazwa_zadania: nazwa.trim(),
      czy_w_kalendarzu: wspolnyKalendarz,
      czy_wykonane: false, // nowe zadanie zawsze startuje jako niewykonane
      id_uzytkownika: idUzytkownika,
      login,
    });
    setNazwa('');
    setWspolnyKalendarz(false);
  };

  return (
    <View>
      <TextInput
        placeholder="Nazwa zadania"
        value={nazwa}
        onChangeText={setNazwa}
      />
      <TouchableOpacity onPress={() => setWspolnyKalendarz((prev) => !prev)}>
        <Text>Wspólny kalendarz: {wspolnyKalendarz ? 'TAK' : 'NIE'}</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={handleSubmit}>
        <Text>Dodaj zadanie</Text>
      </TouchableOpacity>
      {blad ? <Text>{blad}</Text> : null}
    </View>
  );
}

describe('1. Niestandardowe zadania — test komponentowy', () => {
  it('po wpisaniu nazwy, włączeniu wspólnego kalendarza i kliknięciu dodaje zadanie', () => {
    const onDodaj = vi.fn();

    render(
      <FormularzNiestandardowegoZadania
        onDodaj={onDodaj}
        idUzytkownika={2}
        login="ola"
      />
    );

    fireEvent.change(screen.getByPlaceholderText('Nazwa zadania'), {
      target: { value: 'Posprzątać balkon' },
    });
    fireEvent.click(screen.getByText(/Wspólny kalendarz/i)); // przełączamy na TAK
    fireEvent.click(screen.getByRole('button', { name: /dodaj zadanie/i }));

    expect(onDodaj).toHaveBeenCalledTimes(1);
    expect(onDodaj).toHaveBeenCalledWith({
      nazwa_zadania: 'Posprzątać balkon',
      czy_w_kalendarzu: true,
      czy_wykonane: false,
      id_uzytkownika: 2,
      login: 'ola',
    });
  });

  it('pokazuje komunikat błędu i nie wywołuje onDodaj przy pustej nazwie', () => {
    const onDodaj = vi.fn();

    render(
      <FormularzNiestandardowegoZadania
        onDodaj={onDodaj}
        idUzytkownika={2}
        login="ola"
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /dodaj zadanie/i })); // klik przy pustym polu

    expect(screen.getByText('Wpisz nazwę zadania!')).toBeTruthy();
    expect(onDodaj).not.toHaveBeenCalled();
  });
});