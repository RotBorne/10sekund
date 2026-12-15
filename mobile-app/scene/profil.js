import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, TouchableOpacity, TextInput, ScrollView, Platform, Modal } from 'react-native';
import { useFonts } from 'expo-font';
import { useState, useEffect, useMemo } from 'react';

import TopNav from './topnav';
import { getSessionUser, setSessionUser } from './session';
import { zbudujMapeKolorowObowiazkow, PALETA_KOLOROW } from './kolory';

const API_URL = Platform.OS === 'web'
    ? 'http://localhost:5000'
    : 'http://10.0.2.2:5000';

const formatujDateNaPL = (d) => {
    const dzien = String(d.getDate()).padStart(2, '0');
    const miesiac = String(d.getMonth() + 1).padStart(2, '0');
    const rok = d.getFullYear();
    return `${dzien}.${miesiac}.${rok}`;
};

const formatujDateDoBazy = (d) => {
    const rok = d.getFullYear();
    const miesiac = String(d.getMonth() + 1).padStart(2, '0');
    const dzien = String(d.getDate()).padStart(2, '0');
    return `${rok}-${miesiac}-${dzien}`;
};

const pobierzPoczatekTygodnia = (data) => {
    const d = new Date(data);
    const dzienTygodnia = d.getDay();
    const roznica = d.getDate() - dzienTygodnia + (dzienTygodnia === 0 ? -6 : 1);
    return new Date(d.setDate(roznica));
};

const IkonaLudzika = ({ wykonane }) => (
    <View style={[styles.personIconWrap, wykonane && { opacity: 0.45 }]}>
        <View style={styles.personHead} />
        <View style={styles.personBody} />
    </View>
);

export default function Profil({ navigation, route }) {
    const [nazwaZadania, setNazwaZadania] = useState('');
    const [dataZadania, setDataZadania] = useState('');

    const [zadania, setZadania] = useState([]);
    const [obowiazki, setObowiazki] = useState([]);
    const [komunikat, setKomunikat] = useState('');
    const [poczatekTygodnia, setPoczatekTygodnia] = useState(pobierzPoczatekTygodnia(new Date()));
    const [pokazFormularz, setPokazFormularz] = useState(false);
    const [wybraneZadanie, setWybraneZadanie] = useState(null);
    const [potwierdzUsuniecie, setPotwierdzUsuniecie] = useState(false);

    const sessionUser = getSessionUser() || route?.params?.user;
    const userLogin = sessionUser?.login || route?.params?.login || '';
    const [idUzytkownika, setIdUzytkownika] = useState(sessionUser?.id_uzytkownika || route?.params?.id_uzytkownika || 1);
    const [idRodziny, setIdRodziny] = useState(sessionUser?.id_rodziny || null);
    const [typMieszkanca, setTypMieszkanca] = useState(sessionUser?.typ_mieszkanca || 'czlonek');

    const isAdmin = typMieszkanca === 'admin';

    const { mapaPoNazwie } = useMemo(() => zbudujMapeKolorowObowiazkow(obowiazki), [obowiazki]);

    const dzisiajIso = formatujDateDoBazy(new Date());
    const dniTygodniaNazwy = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];
    const dniTygodnia = dniTygodniaNazwy.map((nazwa, index) => {
        const d = new Date(poczatekTygodnia);
        d.setDate(d.getDate() + index);
        const isoDate = formatujDateDoBazy(d);
        return {
            nazwa,
            isoDate,
            displayDate: formatujDateNaPL(d),
            isToday: isoDate === dzisiajIso,
        };
    });

    const koniecTygodnia = new Date(poczatekTygodnia);
    koniecTygodnia.setDate(koniecTygodnia.getDate() + 6);
    const zakresEtykieta = `${formatujDateNaPL(poczatekTygodnia).slice(0, 5)} – ${formatujDateNaPL(koniecTygodnia).slice(0, 5)}`;

    const poprzedniTydzien = () => {
        const nowaData = new Date(poczatekTygodnia);
        nowaData.setDate(nowaData.getDate() - 7);
        setPoczatekTygodnia(nowaData);
    };

    const nastepnyTydzien = () => {
        const nowaData = new Date(poczatekTygodnia);
        nowaData.setDate(nowaData.getDate() + 7);
        setPoczatekTygodnia(nowaData);
    };

    const pobierzZadania = async () => {
        const activeSession = getSessionUser() || route?.params?.user;
        let resolvedUserId = activeSession?.id_uzytkownika || idUzytkownika;
        let resolvedRodzinaId = activeSession?.id_rodziny || idRodziny;
        const loginDoZapytania = activeSession?.login || userLogin;

        if (loginDoZapytania) {
            try {
                const resU = await fetch(`${API_URL}/api/uzytkownik-pelne-dane/${loginDoZapytania}`);
                if (resU.ok) {
                    const uData = await resU.json();
                    if (uData.id_uzytkownika) {
                        resolvedUserId = uData.id_uzytkownika;
                        setIdUzytkownika(uData.id_uzytkownika);
                    }
                    if (uData.id_rodziny) {
                        resolvedRodzinaId = uData.id_rodziny;
                        setIdRodziny(uData.id_rodziny);
                    }
                    if (uData.typ_mieszkanca) {
                        setTypMieszkanca(uData.typ_mieszkanca);
                    }
                    setSessionUser({ ...(activeSession || {}), ...uData });
                }
            } catch (e) {
                console.error('Błąd dociągania sesji:', e);
            }
        }

        try {
            const response = await fetch(`${API_URL}/api/zadania/${resolvedUserId}`);
            const data = await response.json();
            if (response.ok && Array.isArray(data)) {
                setZadania(data);
            }
            if (resolvedRodzinaId) {
                const resObow = await fetch(`${API_URL}/api/obowiazki/${resolvedRodzinaId}`);
                if (resObow.ok) {
                    const dataObow = await resObow.json();
                    if (Array.isArray(dataObow)) setObowiazki(dataObow);
                }
            }
        } catch (err) {
            console.error('Błąd pobierania zadań:', err);
        }
    };

    useEffect(() => {
        pobierzZadania();
        const unsubscribe = navigation?.addListener?.('focus', () => {
            pobierzZadania();
        });
        return unsubscribe;
    }, [idUzytkownika, idRodziny, navigation]);

    const dodajZadanie = async () => {
        if (!nazwaZadania.trim()) {
            setKomunikat('Wpisz nazwę zadania!');
            return;
        }

        if (!dataZadania.trim()) {
            setKomunikat('Podaj datę zadania!');
            return;
        }

        let dataDoBazy = null;
        const wpisanaData = dataZadania.trim();
        const separator = wpisanaData.includes('.') ? '.' : '-';
        const czesci = wpisanaData.split(separator);
        if (czesci.length === 3) {
            if (czesci[0].length <= 2 && czesci[2].length === 4) {
                dataDoBazy = `${czesci[2]}-${czesci[1].padStart(2, '0')}-${czesci[0].padStart(2, '0')}`;
            } else if (czesci[0].length === 4) {
                dataDoBazy = `${czesci[0]}-${czesci[1].padStart(2, '0')}-${czesci[2].padStart(2, '0')}`;
            }
        } else {
            dataDoBazy = wpisanaData;
        }

        try {
            const response = await fetch(`${API_URL}/api/zadania`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nazwa_zadania: nazwaZadania.trim(),
                    data_zadania: dataDoBazy,
                    czy_w_kalendarzu: false,
                    id_uzytkownika: idUzytkownika,
                }),
            });

            if (response.ok) {
                setNazwaZadania('');
                setDataZadania('');
                setKomunikat('');
                setPokazFormularz(false);
                pobierzZadania();
            } else {
                const errData = await response.json();
                setKomunikat(errData.error || 'Błąd dodawania zadania');
            }
        } catch (err) {
            console.error('Błąd połączenia:', err);
            setKomunikat('Błąd połączenia z serwerem!');
        }
    };

    const aktualizujZadanie = async (idZadania, pola) => {
        try {
            const response = await fetch(`${API_URL}/api/zadania/${idZadania}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...pola, id_uzytkownika_akcja: idUzytkownika }),
            });

            if (response.ok) {
                setZadania((prev) =>
                    prev.map((z) => (z.id_zadania === idZadania ? { ...z, ...pola } : z))
                );
                if (wybraneZadanie && wybraneZadanie.id_zadania === idZadania) {
                    setWybraneZadanie((prev) => ({ ...prev, ...pola }));
                }
            }
        } catch (err) {
            console.error('Błąd aktualizacji zadania:', err);
        }
    };

    const zmienStatusZadania = async (idZadania, aktualnyStatus) => {
        await aktualizujZadanie(idZadania, { czy_wykonane: !aktualnyStatus });
    };

    const usunZadanie = async (idZadania) => {
        const id = idZadania || wybraneZadanie?.id_zadania || wybraneZadanie?.id;
        if (!id) return;

        try {
            let response = await fetch(`${API_URL}/api/zadania/${id}?id_uzytkownika_akcja=${idUzytkownika}`, {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id_uzytkownika_akcja: idUzytkownika }),
            });

            if (!response.ok) {
                response = await fetch(`${API_URL}/api/zadania/${id}/delete`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id_uzytkownika_akcja: idUzytkownika }),
                });
            }

            if (response.ok) {
                setZadania((prev) => prev.filter((z) => Number(z.id_zadania) !== Number(id)));
                setPotwierdzUsuniecie(false);
                setWybraneZadanie(null);
                pobierzZadania();
            } else {
                const errJson = await response.json().catch(() => ({}));
                alert(errJson.error || 'Błąd podczas usuwania zadania.');
            }
        } catch (err) {
            console.error('Błąd usuwania zadania:', err);
            alert('Błąd połączenia z serwerem podczas usuwania zadania.');
        }
    };

    const [fontsLoaded] = useFonts({
        'common font': require('../assets/OpenSans-VariableFont_wdth,wght.ttf'),
    });
    if (!fontsLoaded) {
        return <Text>błąd przy ładowaniu czcionki</Text>;
    }

    const czyRotacyjneWybrane = wybraneZadanie?.czas_powtarzania === 'rotacyjne';
    const czyMozeUsunac = wybraneZadanie && (czyRotacyjneWybrane ? isAdmin : true);

    return (
        <View style={styles.container}>
            <TopNav navigation={navigation} activeScreen="Profil" />

            <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.body}>
                <View style={styles.headerRow}>
                    <View>
                        <Text style={styles.whiteHeaderTitle}>Twoja lista</Text>
                        <Text style={styles.subtitleText}>{userLogin || 'użytkownik'}</Text>
                    </View>
                    <TouchableOpacity
                        style={styles.addDashedBtn}
                        onPress={() => {
                            setKomunikat('');
                            setPokazFormularz(true);
                        }}
                    >
                        <Text style={styles.addDashedBtnText}>+ Dodaj zadanie</Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.weekPill}>
                    <TouchableOpacity onPress={poprzedniTydzien} style={styles.weekArrowBtn}>
                        <Text style={styles.weekArrowText}>◀</Text>
                    </TouchableOpacity>
                    <Text style={styles.weekRangeText}>{zakresEtykieta}</Text>
                    <TouchableOpacity onPress={nastepnyTydzien} style={styles.weekArrowBtn}>
                        <Text style={styles.weekArrowText}>▶</Text>
                    </TouchableOpacity>
                </View>

                {komunikat !== '' && <Text style={styles.errorBanner}>{komunikat}</Text>}

                {dniTygodnia.map((dzien) => {
                    const zadaniaDlaDnia = zadania.filter((z) => {
                        if (!z.data_zadania) return false;
                        return z.data_zadania.substring(0, 10) === dzien.isoDate;
                    });

                    return (
                        <View
                            key={dzien.isoDate}
                            style={[styles.dayCard, dzien.isToday && styles.dayCardToday]}
                        >
                            <View style={styles.dayCardHeader}>
                                <View style={styles.dayTitleRow}>
                                    <Text style={styles.dayName}>{dzien.nazwa}</Text>
                                    {dzien.isToday && (
                                        <View style={styles.todayBadge}>
                                            <Text style={styles.todayBadgeText}>DZISIAJ</Text>
                                        </View>
                                    )}
                                </View>
                                <Text style={styles.dayDate}>{dzien.displayDate}</Text>
                            </View>

                            {zadaniaDlaDnia.length === 0 ? (
                                <Text style={styles.emptyDayText}>Brak zadań</Text>
                            ) : (
                                zadaniaDlaDnia.map((zadanie, idx) => {
                                    const isRotacyjne = zadanie.czas_powtarzania === 'rotacyjne';
                                    const nazwaUpper = (zadanie.nazwa_zadania || '').trim().toUpperCase();
                                    const kolorZadania =
                                        mapaPoNazwie[nazwaUpper] || PALETA_KOLOROW[idx % PALETA_KOLOROW.length];
                                    const weWspolnymKalendarzu = Boolean(zadanie.czy_w_kalendarzu) || isRotacyjne;

                                    return (
                                        <View key={zadanie.id_zadania} style={styles.taskRow}>
                                            <TouchableOpacity
                                                onPress={() => zmienStatusZadania(zadanie.id_zadania, zadanie.czy_wykonane)}
                                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                            >
                                                {isRotacyjne ? (
                                                    <View style={[styles.taskSquare, { backgroundColor: kolorZadania }]}>
                                                        {zadanie.czy_wykonane ? <Text style={styles.checkMark}>✓</Text> : null}
                                                    </View>
                                                ) : (
                                                    <IkonaLudzika wykonane={zadanie.czy_wykonane} />
                                                )}
                                            </TouchableOpacity>

                                            <TouchableOpacity
                                                onPress={() => {
                                                    setPotwierdzUsuniecie(false);
                                                    setWybraneZadanie(zadanie);
                                                }}
                                                style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                                            >
                                                <Text
                                                    style={[
                                                        styles.taskName,
                                                        zadanie.czy_wykonane && styles.taskNameDone,
                                                    ]}
                                                >
                                                    {zadanie.nazwa_zadania}
                                                </Text>

                                                {weWspolnymKalendarzu && (
                                                    <Text style={{ fontSize: 17, marginLeft: 8 }}>📅</Text>
                                                )}
                                            </TouchableOpacity>
                                        </View>
                                    );
                                })
                            )}
                        </View>
                    );
                })}
            </ScrollView>

            {/* WYSKAKUJĄCE OKIENKO: DODAJ ZADANIE */}
            <Modal
                visible={pokazFormularz}
                transparent={true}
                animationType="fade"
                onRequestClose={() => {
                    setKomunikat('');
                    setPokazFormularz(false);
                }}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalBox}>
                        <Text style={styles.modalTitle}>Dodaj zadanie</Text>
                        <TextInput
                            style={styles.inputText}
                            placeholder="podaj nazwę zadania"
                            placeholderTextColor="#9ca3af"
                            value={nazwaZadania}
                            onChangeText={(val) => setNazwaZadania(val)}
                        />
                        <TextInput
                            style={styles.inputText}
                            placeholder="podaj datę (DD-MM-YYYY)"
                            placeholderTextColor="#9ca3af"
                            value={dataZadania}
                            onChangeText={(val) => setDataZadania(val)}
                        />

                        {komunikat !== '' && (
                            <Text style={{ color: '#dc2626', fontWeight: '700', marginTop: 6, textAlign: 'center' }}>
                                {komunikat}
                            </Text>
                        )}

                        <TouchableOpacity onPress={dodajZadanie} style={styles.primaryModalBtn}>
                            <Text style={styles.primaryModalBtnText}>Zapisz Zadanie</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => {
                                setKomunikat('');
                                setPokazFormularz(false);
                            }}
                            style={styles.closeButton}
                        >
                            <Text style={styles.closeButtonText}>Anuluj</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* WYSKAKUJĄCE OKIENKO: ZADANIE */}
            <Modal
                visible={wybraneZadanie !== null}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setWybraneZadanie(null)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalBox}>
                        <Text style={styles.modalTitle}>{wybraneZadanie?.nazwa_zadania}</Text>

                        <View style={styles.rowModal}>
                            <Text style={styles.labelModal}>STATUS</Text>
                            <View style={styles.toggleContainer}>
                                <TouchableOpacity
                                    style={[
                                        styles.toggleButton,
                                        wybraneZadanie?.czy_wykonane && styles.toggleButtonActive,
                                    ]}
                                    onPress={() => wybraneZadanie && aktualizujZadanie(wybraneZadanie.id_zadania, { czy_wykonane: true })}
                                >
                                    <Text
                                        style={[
                                            styles.toggleText,
                                            wybraneZadanie?.czy_wykonane && styles.toggleTextActive,
                                        ]}
                                    >
                                        WYKONANE
                                    </Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[
                                        styles.toggleButton,
                                        { borderLeftWidth: 1.5, borderColor: '#4b72d6' },
                                        !wybraneZadanie?.czy_wykonane && styles.toggleButtonActive,
                                    ]}
                                    onPress={() => wybraneZadanie && aktualizujZadanie(wybraneZadanie.id_zadania, { czy_wykonane: false })}
                                >
                                    <Text
                                        style={[
                                            styles.toggleText,
                                            !wybraneZadanie?.czy_wykonane && styles.toggleTextActive,
                                        ]}
                                    >
                                        NIE WYKONANE
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        {!czyRotacyjneWybrane && (
                            <View style={styles.rowModal}>
                                <Text style={styles.labelModal}>WSPÓLNY KALENDARZ</Text>
                                <View style={styles.toggleContainer}>
                                    <TouchableOpacity
                                        style={[
                                            styles.toggleButton,
                                            wybraneZadanie?.czy_w_kalendarzu && styles.toggleButtonActive,
                                        ]}
                                        onPress={() => wybraneZadanie && aktualizujZadanie(wybraneZadanie.id_zadania, { czy_w_kalendarzu: true })}
                                    >
                                        <Text
                                            style={[
                                                styles.toggleText,
                                                wybraneZadanie?.czy_w_kalendarzu && styles.toggleTextActive,
                                            ]}
                                        >
                                            POKAŻ
                                        </Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[
                                            styles.toggleButton,
                                            { borderLeftWidth: 1.5, borderColor: '#4b72d6' },
                                            !wybraneZadanie?.czy_w_kalendarzu && styles.toggleButtonActive,
                                        ]}
                                        onPress={() => wybraneZadanie && aktualizujZadanie(wybraneZadanie.id_zadania, { czy_w_kalendarzu: false })}
                                    >
                                        <Text
                                            style={[
                                                styles.toggleText,
                                                !wybraneZadanie?.czy_w_kalendarzu && styles.toggleTextActive,
                                            ]}
                                        >
                                            UKRYJ
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        {/* USUWANIE (DLA INDYWIDUALNYCH WŁAŚCICIEL, DLA ROTACYJNYCH ADMIN) */}
                        {czyMozeUsunac && (
                            <View style={styles.editSection}>
                                {!potwierdzUsuniecie ? (
                                    <TouchableOpacity
                                        style={styles.deleteButton}
                                        onPress={() => setPotwierdzUsuniecie(true)}
                                    >
                                        <Text style={styles.deleteButtonText}>USUŃ</Text>
                                    </TouchableOpacity>
                                ) : (
                                    <View style={styles.confirmBox}>
                                        <View style={styles.confirmButtonsRow}>
                                            <TouchableOpacity
                                                style={styles.confirmYesBtn}
                                                onPress={() => {
                                                    const id = wybraneZadanie?.id_zadania || wybraneZadanie?.id;
                                                    if (id) usunZadanie(id);
                                                }}
                                            >
                                                <Text style={styles.confirmYesText}>Tak, usuń</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                style={styles.confirmNoBtn}
                                                onPress={() => setPotwierdzUsuniecie(false)}
                                            >
                                                <Text style={styles.confirmNoText}>Anuluj</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                )}
                            </View>
                        )}

                        <TouchableOpacity
                            style={styles.closeButton}
                            onPress={() => setWybraneZadanie(null)}
                        >
                            <Text style={styles.closeButtonText}>Zamknij</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <StatusBar style="auto" />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#89a8e6' },
    bodyScroll: { flex: 1, backgroundColor: '#89a8e6' },
    body: { alignItems: 'center', paddingVertical: 18, paddingHorizontal: 14, paddingBottom: 50 },
    headerRow: {
        width: '100%',
        maxWidth: 920,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    whiteHeaderTitle: { fontSize: 30, fontWeight: '800', color: '#ffffff', fontFamily: 'common font' },
    subtitleText: { fontSize: 13, fontWeight: '700', color: '#eef2ff', fontFamily: 'common font' },
    addDashedBtn: {
        borderWidth: 1.5,
        borderColor: 'rgba(255,255,255,0.85)',
        borderStyle: 'dashed',
        backgroundColor: 'rgba(255,255,255,0.16)',
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 14,
    },
    addDashedBtnText: { fontSize: 13, fontWeight: '800', color: '#ffffff', fontFamily: 'common font' },
    weekPill: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.25)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.45)',
        borderRadius: 999,
        paddingVertical: 7,
        paddingHorizontal: 18,
        marginBottom: 16,
        gap: 18,
    },
    weekArrowBtn: { paddingHorizontal: 6 },
    weekArrowText: { color: '#ffffff', fontSize: 16, fontWeight: 'bold' },
    weekRangeText: { color: '#ffffff', fontSize: 16, fontWeight: '700', fontFamily: 'common font' },
    errorBanner: { color: '#fee2e2', fontSize: 14, fontWeight: '700', marginBottom: 10 },
    dayCard: {
        width: '100%',
        maxWidth: 920,
        backgroundColor: '#ffffff',
        borderWidth: 2,
        borderColor: '#5a82e0',
        borderRadius: 18,
        padding: 15,
        marginBottom: 12,
        shadowColor: '#1e3a8a',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 3,
    },
    dayCardToday: { borderWidth: 3, borderColor: '#f5c518', shadowColor: '#f5c518', shadowOpacity: 0.35 },
    dayCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottomWidth: 1,
        borderBottomColor: '#e5e7eb',
        paddingBottom: 8,
        marginBottom: 8,
    },
    dayTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    dayName: { fontSize: 18, fontWeight: '800', color: '#111827', fontFamily: 'common font' },
    todayBadge: { backgroundColor: '#4b72d6', borderRadius: 999, paddingVertical: 2, paddingHorizontal: 9 },
    todayBadgeText: { color: '#ffffff', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
    dayDate: { fontSize: 14, fontWeight: '600', color: '#374151', fontFamily: 'common font' },
    emptyDayText: { fontSize: 14, color: '#9ca3af', fontFamily: 'common font', paddingVertical: 4 },
    taskRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, gap: 10 },
    taskSquare: {
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.18)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkMark: { fontSize: 13, fontWeight: '900', color: '#111827' },
    personIconWrap: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
    personHead: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#9ca3af', marginBottom: 2 },
    personBody: {
        width: 15,
        height: 8,
        borderTopLeftRadius: 8,
        borderTopRightRadius: 8,
        borderBottomLeftRadius: 2,
        borderBottomRightRadius: 2,
        backgroundColor: '#9ca3af',
    },
    taskName: { fontSize: 16, fontWeight: '700', color: '#111827', fontFamily: 'common font', flex: 1 },
    taskNameDone: { textDecorationLine: 'line-through', color: '#9ca3af' },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 15,
    },
    modalBox: {
        width: '92%',
        maxWidth: 440,
        backgroundColor: '#ffffff',
        borderRadius: 20,
        padding: 22,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.25,
        shadowRadius: 14,
        elevation: 10,
    },
    modalTitle: {
        fontSize: 22,
        fontWeight: '800',
        color: '#111827',
        fontFamily: 'common font',
        textAlign: 'center',
        marginBottom: 14,
    },
    inputText: {
        borderWidth: 1.5,
        borderColor: '#cbd5e1',
        backgroundColor: '#f8fafc',
        fontSize: 16,
        fontFamily: 'common font',
        padding: 10,
        borderRadius: 10,
        marginVertical: 6,
        color: '#111827',
    },
    primaryModalBtn: {
        backgroundColor: '#4b72d6',
        borderRadius: 12,
        paddingVertical: 12,
        alignItems: 'center',
        marginTop: 12,
    },
    primaryModalBtnText: { color: '#ffffff', fontSize: 16, fontWeight: '700', fontFamily: 'common font' },
    rowModal: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginVertical: 10,
        gap: 8,
    },
    labelModal: { fontSize: 14, fontFamily: 'common font', fontWeight: '700', color: '#111827', flex: 1 },
    toggleContainer: {
        flexDirection: 'row',
        borderWidth: 1.5,
        borderColor: '#4b72d6',
        borderRadius: 10,
        overflow: 'hidden',
    },
    toggleButton: { paddingVertical: 7, paddingHorizontal: 11, backgroundColor: '#ffffff' },
    toggleButtonActive: { backgroundColor: '#4b72d6' },
    toggleText: { fontSize: 12, fontWeight: '700', fontFamily: 'common font', color: '#4b72d6' },
    toggleTextActive: { color: '#ffffff' },
    editSection: {
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#e5e7eb',
    },
    deleteButton: {
        width: '100%',
        paddingVertical: 11,
        borderRadius: 12,
        backgroundColor: '#fee2e2',
        alignItems: 'center',
    },
    deleteButtonText: { color: '#dc2626', fontSize: 15, fontWeight: '700', fontFamily: 'common font' },
    confirmBox: {
        backgroundColor: '#fef2f2',
        borderWidth: 1,
        borderColor: '#fecaca',
        borderRadius: 12,
        padding: 12,
    },
    confirmButtonsRow: { flexDirection: 'row', gap: 8 },
    confirmYesBtn: {
        flex: 1,
        backgroundColor: '#ef4444',
        paddingVertical: 9,
        borderRadius: 10,
        alignItems: 'center',
    },
    confirmYesText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
    confirmNoBtn: {
        flex: 1,
        backgroundColor: '#e2e8f0',
        paddingVertical: 9,
        borderRadius: 10,
        alignItems: 'center',
    },
    confirmNoText: { color: '#1e293b', fontWeight: '700', fontSize: 14 },
    closeButton: {
        width: '100%',
        marginTop: 10,
        paddingVertical: 11,
        borderRadius: 12,
        backgroundColor: '#e2e8f0',
        alignItems: 'center',
    },
    closeButtonText: { color: '#1e293b', fontSize: 15, fontWeight: '700', fontFamily: 'common font' },
});