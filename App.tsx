import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type Card = {
  id: string;
  front: string;
  back: string;
  mastered: boolean;
};

type Deck = {
  id: string;
  title: string;
  subject: string;
  color: string;
  icon: string;
  cards: Card[];
};

type Screen = 'home' | 'deck' | 'study' | 'progress';
type FormType = 'deck' | 'card' | null;

const STORAGE_KEY = '@littlebylittle/decks';
const palette = {
  background: '#F6F5F0',
  surface: '#FFFFFF',
  ink: '#26332D',
  muted: '#858B84',
  line: '#E8E8E1',
  green: '#536E5B',
  paleGreen: '#E8EFE8',
  gold: '#EBCB82',
  paleGold: '#F8F0DE',
};

const starterDecks: Deck[] = [
  {
    id: 'biology',
    title: 'Cell biology',
    subject: 'BIOLOGY',
    color: '#E7EFE8',
    icon: '✳',
    cards: [
      { id: 'b1', front: 'What is the powerhouse of the cell?', back: 'The mitochondrion. It produces most of the energy a cell needs.', mastered: false },
      { id: 'b2', front: 'What does the cell membrane do?', back: 'It controls what enters and leaves the cell.', mastered: false },
      { id: 'b3', front: 'Where is DNA stored in a eukaryotic cell?', back: 'In the nucleus.', mastered: false },
      { id: 'b4', front: 'What is photosynthesis?', back: 'The process plants use to turn light, water, and carbon dioxide into glucose and oxygen.', mastered: false },
    ],
  },
  {
    id: 'spanish',
    title: 'Spanish basics',
    subject: 'LANGUAGES',
    color: '#F5E9DB',
    icon: '✿',
    cards: [
      { id: 's1', front: 'Good morning', back: 'Buenos días', mastered: false },
      { id: 's2', front: 'Thank you very much', back: 'Muchas gracias', mastered: false },
      { id: 's3', front: 'Where is the library?', back: '¿Dónde está la biblioteca?', mastered: false },
    ],
  },
  {
    id: 'history',
    title: 'World history',
    subject: 'HISTORY',
    color: '#E9E8F2',
    icon: '◈',
    cards: [
      { id: 'h1', front: 'In what year did the Berlin Wall fall?', back: '1989', mastered: false },
      { id: 'h2', front: 'Which ancient civilization built Machu Picchu?', back: 'The Inca civilization.', mastered: false },
    ],
  },
];

function isDeckList(value: unknown): value is Deck[] {
  return (
    Array.isArray(value) &&
    value.every(
      (deck) =>
        deck !== null &&
        typeof deck === 'object' &&
        typeof deck.id === 'string' &&
        typeof deck.title === 'string' &&
        typeof deck.subject === 'string' &&
        typeof deck.color === 'string' &&
        typeof deck.icon === 'string' &&
        Array.isArray(deck.cards) &&
        deck.cards.every(
          (card: unknown) =>
            card !== null &&
            typeof card === 'object' &&
            'id' in card &&
            'front' in card &&
            'back' in card &&
            'mastered' in card &&
            typeof card.id === 'string' &&
            typeof card.front === 'string' &&
            typeof card.back === 'string' &&
            typeof card.mastered === 'boolean',
        ),
    )
  );
}

function ActionButton({
  label,
  onPress,
  light = false,
}: {
  label: string;
  onPress: () => void;
  light?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,
        light && styles.actionButtonLight,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.actionButtonText, light && styles.actionButtonLightText]}>{label}</Text>
    </Pressable>
  );
}

export default function App() {
  const [decks, setDecks] = useState<Deck[]>(starterDecks);
  const [storageReady, setStorageReady] = useState(false);
  const [canPersist, setCanPersist] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [formType, setFormType] = useState<FormType>(null);
  const [deckTitle, setDeckTitle] = useState('');
  const [deckSubject, setDeckSubject] = useState('');
  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [studyIndex, setStudyIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [sessionKnown, setSessionKnown] = useState(0);
  const [studyComplete, setStudyComplete] = useState(false);

  useEffect(() => {
    let mounted = true;
    const loadDecks = async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_KEY);
        if (!mounted) return;
        if (saved !== null) {
          const parsed: unknown = JSON.parse(saved);
          if (!isDeckList(parsed)) {
            throw new Error('Saved flashcards are not in the expected format.');
          }
          setDecks(parsed);
        }
        setCanPersist(true);
      } catch (error) {
        if (mounted) {
          setStorageError(error instanceof Error ? error.message : 'Could not load saved flashcards.');
        }
      } finally {
        if (mounted) setStorageReady(true);
      }
    };
    void loadDecks();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!storageReady || !canPersist) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(decks)).catch((error: unknown) => {
      setStorageError(error instanceof Error ? error.message : 'Could not save your flashcards.');
    });
  }, [decks, storageReady, canPersist]);

  const activeDeck = decks.find((deck) => deck.id === activeDeckId) ?? null;
  const totalCards = decks.reduce((total, deck) => total + deck.cards.length, 0);
  const masteredCards = decks.reduce(
    (total, deck) => total + deck.cards.filter((card) => card.mastered).length,
    0,
  );
  const dueCards = totalCards - masteredCards;
  const currentCard = activeDeck?.cards[studyIndex];

  const openDeck = (deck: Deck) => {
    setActiveDeckId(deck.id);
    setScreen('deck');
  };

  const startStudy = () => {
    if (!activeDeck || activeDeck.cards.length === 0) return;
    setStudyIndex(0);
    setIsFlipped(false);
    setSessionKnown(0);
    setStudyComplete(false);
    setScreen('study');
  };

  const saveDeck = () => {
    const title = deckTitle.trim();
    if (!title) {
      setFormError('Add a name for your collection to continue.');
      return;
    }
    const deck: Deck = {
      id: `deck-${Date.now()}`,
      title,
      subject: deckSubject.trim() || 'MY DECK',
      color: '#E8EFE8',
      icon: '✦',
      cards: [],
    };
    setDecks((current) => [...current, deck]);
    setActiveDeckId(deck.id);
    setDeckTitle('');
    setDeckSubject('');
    setFormError(null);
    setFormType(null);
    setScreen('deck');
  };

  const saveCard = () => {
    const front = cardFront.trim();
    const back = cardBack.trim();
    if (!activeDeck) {
      setFormError('Could not find this deck. Close this form and open the deck again.');
      return;
    }
    if (!front || !back) {
      setFormError('Add both a question and an answer to save this card.');
      return;
    }
    setDecks((current) =>
      current.map((deck) =>
        deck.id === activeDeck.id
          ? {
              ...deck,
              cards: [...deck.cards, { id: `card-${Date.now()}`, front, back, mastered: false }],
            }
          : deck,
      ),
    );
    setCardFront('');
    setCardBack('');
    setFormError(null);
    setFormType(null);
  };

  const markCard = (mastered: boolean) => {
    if (!activeDeck || !currentCard) return;
    setDecks((current) =>
      current.map((deck) =>
        deck.id === activeDeck.id
          ? {
              ...deck,
              cards: deck.cards.map((card) =>
                card.id === currentCard.id ? { ...card, mastered } : card,
              ),
            }
          : deck,
      ),
    );
    if (mastered) setSessionKnown((count) => count + 1);
    setIsFlipped(false);
    if (studyIndex + 1 >= activeDeck.cards.length) {
      setStudyComplete(true);
    } else {
      setStudyIndex((index) => index + 1);
    }
  };

  const closeForm = () => {
    setFormType(null);
    setDeckTitle('');
    setDeckSubject('');
    setCardFront('');
    setCardBack('');
    setFormError(null);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      {screen === 'home' && (
        <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <View style={styles.brand}>
              <View style={styles.brandMark}><Text style={styles.brandMarkText}>l</Text></View>
              <Text style={styles.brandName}>little by little</Text>
            </View>
            <View style={styles.avatar}><Text style={styles.avatarText}>S</Text></View>
          </View>

          <Text style={styles.eyebrow}>YOUR STUDY SPACE</Text>
          <Text style={styles.greeting}>Ready when{'\n'}you are.</Text>
          <Text style={styles.intro}>Small moments of focus add up to something big.</Text>

          <View style={styles.dailyCard}>
            <View style={styles.dailyCopy}>
              <Text style={styles.dailyKicker}>A LITTLE REVIEW GOES A LONG WAY</Text>
              <Text style={styles.dailyTitle}>
                {dueCards > 0 ? `${dueCards} cards\nready for you` : 'You’re all\ncaught up!'}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const firstDeck = decks.find((deck) => deck.cards.length > 0);
                  if (firstDeck) {
                    setActiveDeckId(firstDeck.id);
                    setScreen('study');
                    setStudyIndex(0);
                    setIsFlipped(false);
                    setSessionKnown(0);
                    setStudyComplete(false);
                  }
                }}
                style={styles.dailyLink}
              >
                <Text style={styles.dailyLinkText}>Start a quick review  <Text style={styles.arrow}>→</Text></Text>
              </Pressable>
            </View>
            <View style={styles.sunIllustration}>
              <Text style={styles.sunText}>☼</Text>
              <View style={styles.sunDot} />
            </View>
          </View>

          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>Your decks</Text>
              <Text style={styles.sectionSub}>{decks.length} collections to explore</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setFormType('deck')}
              style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
            >
              <Text style={styles.addButtonText}>＋</Text>
            </Pressable>
          </View>

          <View style={styles.deckList}>
            {decks.map((deck) => {
              const known = deck.cards.filter((card) => card.mastered).length;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${deck.title}, ${deck.cards.length} cards`}
                  key={deck.id}
                  onPress={() => openDeck(deck)}
                  style={({ pressed }) => [styles.deckCard, pressed && styles.pressed]}
                >
                  <View style={[styles.deckIcon, { backgroundColor: deck.color }]}>
                    <Text style={styles.deckIconText}>{deck.icon}</Text>
                  </View>
                  <View style={styles.deckInfo}>
                    <Text style={styles.deckSubject}>{deck.subject}</Text>
                    <Text style={styles.deckTitle}>{deck.title}</Text>
                    <Text style={styles.deckMeta}>
                      {deck.cards.length} {deck.cards.length === 1 ? 'card' : 'cards'}
                      {known > 0 ? `  ·  ${known} mastered` : ''}
                    </Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.footerTip}>
            <Text style={styles.tipIcon}>✦</Text>
            <Text style={styles.tipText}>A few cards today can make tomorrow easier.</Text>
          </View>
          {storageError && <Text style={styles.errorText}>Storage issue: {storageError}</Text>}
          <View style={styles.tabBar}>
            <Pressable onPress={() => setScreen('home')} style={styles.tabItem}>
              <Text style={[styles.tabIcon, styles.tabActive]}>⌂</Text>
              <Text style={[styles.tabLabel, styles.tabActive]}>Library</Text>
            </Pressable>
            <Pressable onPress={() => setScreen('progress')} style={styles.tabItem}>
              <Text style={styles.tabIcon}>◷</Text>
              <Text style={styles.tabLabel}>Progress</Text>
            </Pressable>
          </View>
        </ScrollView>
      )}

      {screen === 'deck' && activeDeck && (
        <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
          <View style={styles.subHeader}>
            <Pressable onPress={() => setScreen('home')} style={styles.backButton}>
              <Text style={styles.backButtonText}>‹</Text>
            </Pressable>
            <Text style={styles.subHeaderTitle}>YOUR DECK</Text>
            <View style={styles.headerSpacer} />
          </View>
          <View style={[styles.deckHero, { backgroundColor: activeDeck.color }]}>
            <Text style={styles.deckHeroIcon}>{activeDeck.icon}</Text>
            <Text style={styles.deckSubject}>{activeDeck.subject}</Text>
            <Text style={styles.deckHeroTitle}>{activeDeck.title}</Text>
            <Text style={styles.deckHeroMeta}>
              {activeDeck.cards.length} {activeDeck.cards.length === 1 ? 'flashcard' : 'flashcards'}
              {'  ·  '}{activeDeck.cards.filter((card) => card.mastered).length} mastered
            </Text>
          </View>
          <View style={styles.deckActions}>
            <ActionButton label="Start studying  →" onPress={startStudy} />
            <ActionButton label="＋  Add card" light onPress={() => setFormType('card')} />
          </View>
          <View style={styles.sectionHeading}>
            <View>
              <Text style={styles.sectionTitle}>All cards</Text>
              <Text style={styles.sectionSub}>Tap a card to preview the answer</Text>
            </View>
          </View>
          {activeDeck.cards.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyIcon}>✦</Text>
              <Text style={styles.emptyTitle}>Your first card is waiting</Text>
              <Text style={styles.emptyCopy}>Add a question and answer to start your collection.</Text>
              <ActionButton label="Create a flashcard" onPress={() => setFormType('card')} />
            </View>
          ) : (
            <View style={styles.previewList}>
              {activeDeck.cards.map((card, index) => (
                <View key={card.id} style={styles.previewCard}>
                  <View style={styles.previewNumber}>
                    <Text style={styles.previewNumberText}>{String(index + 1).padStart(2, '0')}</Text>
                  </View>
                  <View style={styles.previewCopy}>
                    <Text style={styles.previewQuestion}>{card.front}</Text>
                    <Text style={styles.previewAnswer}>{card.back}</Text>
                  </View>
                  <Text style={card.mastered ? styles.masteredDot : styles.unmasteredDot}>
                    {card.mastered ? '✓' : '·'}
                  </Text>
                </View>
              ))}
            </View>
          )}
          {storageError && <Text style={styles.errorText}>Storage issue: {storageError}</Text>}
        </ScrollView>
      )}

      {screen === 'study' && activeDeck && (
        <View style={styles.studyPage}>
          <View style={styles.studyHeader}>
            <Pressable onPress={() => setScreen('deck')} style={styles.backButton}>
              <Text style={styles.backButtonText}>×</Text>
            </Pressable>
            <View style={styles.studyHeaderCopy}>
              <Text style={styles.studyDeckTitle}>{activeDeck.title}</Text>
              {!studyComplete && currentCard && (
                <Text style={styles.studyCounter}>
                  CARD {String(studyIndex + 1).padStart(2, '0')} OF {String(activeDeck.cards.length).padStart(2, '0')}
                </Text>
              )}
            </View>
            <View style={styles.headerSpacer} />
          </View>
          {!studyComplete && currentCard ? (
            <>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${((studyIndex + 1) / activeDeck.cards.length) * 100}%` }]} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isFlipped ? 'Flashcard answer' : 'Reveal flashcard answer'}
                onPress={() => setIsFlipped((flipped) => !flipped)}
                style={({ pressed }) => [styles.flashcard, isFlipped && styles.flashcardBack, pressed && styles.pressed]}
              >
                <View style={styles.flashcardTop}>
                  <Text style={styles.flashcardTag}>{isFlipped ? 'THE ANSWER' : 'YOUR QUESTION'}</Text>
                  <Text style={styles.flashcardSpark}>✳</Text>
                </View>
                <Text style={styles.flashcardText}>{isFlipped ? currentCard.back : currentCard.front}</Text>
                <View style={styles.flashcardBottom}>
                  <Text style={styles.flashcardHint}>
                    {isFlipped ? 'Tap to see the question' : 'Tap the card to reveal'}
                  </Text>
                  <Text style={styles.flashcardPage}>{studyIndex + 1} / {activeDeck.cards.length}</Text>
                </View>
              </Pressable>
              <Text style={styles.studyPrompt}>
                {isFlipped ? 'How well did you know it?' : 'Take a moment to think of the answer.'}
              </Text>
              {isFlipped ? (
                <View style={styles.ratingRow}>
                  <Pressable onPress={() => markCard(false)} style={({ pressed }) => [styles.ratingButton, styles.againButton, pressed && styles.pressed]}>
                    <Text style={styles.ratingEmoji}>↻</Text>
                    <Text style={styles.againText}>Still learning</Text>
                  </Pressable>
                  <Pressable onPress={() => markCard(true)} style={({ pressed }) => [styles.ratingButton, styles.knownButton, pressed && styles.pressed]}>
                    <Text style={styles.ratingEmoji}>✓</Text>
                    <Text style={styles.knownText}>Got it</Text>
                  </Pressable>
                </View>
              ) : (
                <ActionButton label="Reveal answer" onPress={() => setIsFlipped(true)} />
              )}
            </>
          ) : (
            <View style={styles.completeWrap}>
              <View style={styles.completeIcon}><Text style={styles.completeIconText}>✦</Text></View>
              <Text style={styles.eyebrow}>SESSION COMPLETE</Text>
              <Text style={styles.completeTitle}>Look at you,{"\n"}showing up.</Text>
              <Text style={styles.completeCopy}>
                You reviewed {activeDeck.cards.length} {activeDeck.cards.length === 1 ? 'card' : 'cards'} and knew {sessionKnown} of them. Every little bit counts.
              </Text>
              <View style={styles.completeActions}>
                <ActionButton label="Study this deck again" onPress={startStudy} />
                <ActionButton label="Back to deck" light onPress={() => setScreen('deck')} />
              </View>
            </View>
          )}
        </View>
      )}

      {screen === 'progress' && (
        <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
          <View style={styles.subHeader}>
            <Pressable onPress={() => setScreen('home')} style={styles.backButton}>
              <Text style={styles.backButtonText}>‹</Text>
            </Pressable>
            <Text style={styles.subHeaderTitle}>YOUR PROGRESS</Text>
            <View style={styles.headerSpacer} />
          </View>
          <Text style={styles.eyebrow}>KEEP IT GOING</Text>
          <Text style={styles.progressTitle}>Every card is{"\n"}a little win.</Text>
          <View style={styles.statsCard}>
            <View style={styles.statBlock}>
              <Text style={styles.statNumber}>{totalCards}</Text>
              <Text style={styles.statLabel}>TOTAL CARDS</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBlock}>
              <Text style={styles.statNumber}>{masteredCards}</Text>
              <Text style={styles.statLabel}>MASTERED</Text>
            </View>
          </View>
          <View style={styles.progressPanel}>
            <View style={styles.progressPanelHeading}>
              <Text style={styles.progressPanelTitle}>Your library</Text>
              <Text style={styles.progressPanelMeta}>{decks.length} decks</Text>
            </View>
            {decks.map((deck) => {
              const known = deck.cards.filter((card) => card.mastered).length;
              const percent = deck.cards.length ? Math.round((known / deck.cards.length) * 100) : 0;
              return (
                <View key={deck.id} style={styles.deckProgress}>
                  <View style={styles.deckProgressTop}>
                    <Text style={styles.deckProgressName}>{deck.icon}  {deck.title}</Text>
                    <Text style={styles.deckProgressCount}>{known}/{deck.cards.length}</Text>
                  </View>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${percent}%` }]} />
                  </View>
                </View>
              );
            })}
          </View>
          <View style={styles.progressNote}>
            <Text style={styles.tipIcon}>☼</Text>
            <Text style={styles.tipText}>
              {totalCards === 0
                ? 'Create a deck and add a few cards to begin your learning journey.'
                : `${dueCards} ${dueCards === 1 ? 'card is' : 'cards are'} still learning. Keep going at your own pace.`}
            </Text>
          </View>
          {storageError && <Text style={styles.errorText}>Storage issue: {storageError}</Text>}
          <View style={styles.tabBar}>
            <Pressable onPress={() => setScreen('home')} style={styles.tabItem}>
              <Text style={styles.tabIcon}>⌂</Text>
              <Text style={styles.tabLabel}>Library</Text>
            </Pressable>
            <Pressable onPress={() => setScreen('progress')} style={styles.tabItem}>
              <Text style={[styles.tabIcon, styles.tabActive]}>◷</Text>
              <Text style={[styles.tabLabel, styles.tabActive]}>Progress</Text>
            </Pressable>
          </View>
        </ScrollView>
      )}

      <Modal visible={formType !== null} transparent animationType="slide" onRequestClose={closeForm}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <Pressable style={styles.modalScrim} onPress={closeForm} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeading}>
              <View>
                <Text style={styles.eyebrow}>{formType === 'deck' ? 'A FRESH START' : 'ADD TO YOUR DECK'}</Text>
                <Text style={styles.modalTitle}>{formType === 'deck' ? 'New collection' : 'New flashcard'}</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={closeForm} style={styles.modalClose}>
                <Text style={styles.modalCloseText}>×</Text>
              </Pressable>
            </View>
            {formType === 'deck' ? (
              <>
                <Text style={styles.inputLabel}>DECK NAME</Text>
                <TextInput
                  autoFocus
                  maxLength={48}
                  onChangeText={(value) => { setDeckTitle(value); setFormError(null); }}
                  onSubmitEditing={saveDeck}
                  placeholder="e.g. Organic chemistry"
                  placeholderTextColor="#A0A39D"
                  returnKeyType="done"
                  style={styles.textInput}
                  value={deckTitle}
                />
                <Text style={styles.inputLabel}>SUBJECT (OPTIONAL)</Text>
                <TextInput
                  maxLength={24}
                  onChangeText={(value) => { setDeckSubject(value); setFormError(null); }}
                  onSubmitEditing={saveDeck}
                  placeholder="e.g. SCIENCE"
                  placeholderTextColor="#A0A39D"
                  returnKeyType="done"
                  style={styles.textInput}
                  value={deckSubject}
                />
                {formError && <Text style={styles.errorText}>{formError}</Text>}
                <ActionButton label="Create collection  →" onPress={saveDeck} />
              </>
            ) : (
              <>
                <Text style={styles.inputLabel}>QUESTION / FRONT</Text>
                <TextInput
                  autoFocus
                  multiline
                  onChangeText={(value) => { setCardFront(value); setFormError(null); }}
                  placeholder="Write a question or prompt"
                  placeholderTextColor="#A0A39D"
                  style={[styles.textInput, styles.multilineInput]}
                  value={cardFront}
                />
                <Text style={styles.inputLabel}>ANSWER / BACK</Text>
                <TextInput
                  multiline
                  onChangeText={(value) => { setCardBack(value); setFormError(null); }}
                  placeholder="Write the answer"
                  placeholderTextColor="#A0A39D"
                  style={[styles.textInput, styles.multilineInput]}
                  value={cardBack}
                />
                {formError && <Text style={styles.errorText}>{formError}</Text>}
                <ActionButton label="Save flashcard  →" onPress={saveCard} />
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: palette.background },
  page: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 26 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 36 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandMark: { width: 30, height: 30, borderRadius: 10, backgroundColor: palette.green, alignItems: 'center', justifyContent: 'center' },
  brandMarkText: { color: '#FFFFFF', fontSize: 23, lineHeight: 27, fontWeight: '700', fontStyle: 'italic' },
  brandName: { color: palette.ink, fontSize: 15, fontWeight: '700', letterSpacing: -0.3 },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: palette.paleGold, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#826739', fontWeight: '700', fontSize: 13 },
  eyebrow: { color: palette.green, fontSize: 10, fontWeight: '800', letterSpacing: 1.5, marginBottom: 12 },
  greeting: { color: palette.ink, fontSize: 38, lineHeight: 42, fontWeight: '600', letterSpacing: -1.5 },
  intro: { color: palette.muted, fontSize: 14, lineHeight: 21, marginTop: 10, marginBottom: 24, maxWidth: 300 },
  dailyCard: { minHeight: 186, backgroundColor: palette.green, borderRadius: 22, padding: 21, overflow: 'hidden', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 30 },
  dailyCopy: { flex: 1, zIndex: 1 },
  dailyKicker: { fontSize: 9, fontWeight: '800', letterSpacing: 1.1, color: '#DCE6DB', marginBottom: 10 },
  dailyTitle: { fontSize: 27, lineHeight: 30, fontWeight: '600', letterSpacing: -0.6, color: '#FFFFFF' },
  dailyLink: { marginTop: 16, alignSelf: 'flex-start' },
  dailyLinkText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  arrow: { fontSize: 16 },
  sunIllustration: { width: 92, height: 92, borderRadius: 46, backgroundColor: '#69816D', position: 'absolute', right: 12, top: 46, alignItems: 'center', justifyContent: 'center' },
  sunText: { fontSize: 65, color: palette.gold, lineHeight: 74 },
  sunDot: { position: 'absolute', width: 9, height: 9, borderRadius: 5, backgroundColor: '#F1E2BE', top: 1, right: 17 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  sectionTitle: { color: palette.ink, fontSize: 20, fontWeight: '700', letterSpacing: -0.5 },
  sectionSub: { color: palette.muted, fontSize: 12, marginTop: 4 },
  addButton: { width: 38, height: 38, borderRadius: 13, backgroundColor: palette.ink, alignItems: 'center', justifyContent: 'center' },
  addButtonText: { color: '#FFFFFF', fontSize: 25, lineHeight: 29, fontWeight: '300' },
  deckList: { gap: 10 },
  deckCard: { minHeight: 92, backgroundColor: palette.surface, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 13 },
  deckIcon: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  deckIconText: { fontSize: 27, color: palette.ink },
  deckInfo: { flex: 1 },
  deckSubject: { color: palette.muted, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  deckTitle: { color: palette.ink, fontSize: 15, fontWeight: '700', marginTop: 4 },
  deckMeta: { color: palette.muted, fontSize: 11, marginTop: 4 },
  chevron: { color: '#A7ABA5', fontSize: 25, paddingHorizontal: 3 },
  footerTip: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 21, paddingHorizontal: 4 },
  tipIcon: { fontSize: 20, color: '#B4945F' },
  tipText: { color: palette.muted, fontSize: 12, lineHeight: 18, flex: 1 },
  tabBar: { borderTopWidth: 1, borderTopColor: palette.line, marginTop: 7, paddingTop: 13, flexDirection: 'row', justifyContent: 'space-around' },
  tabItem: { alignItems: 'center', gap: 3, minWidth: 70 },
  tabIcon: { color: '#A1A59F', fontSize: 21, lineHeight: 24 },
  tabLabel: { color: '#A1A59F', fontSize: 10, fontWeight: '600' },
  tabActive: { color: palette.green },
  subHeader: { minHeight: 45, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 25 },
  backButton: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  backButtonText: { color: palette.ink, fontSize: 27, lineHeight: 31, marginTop: -3 },
  subHeaderTitle: { color: palette.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 },
  headerSpacer: { width: 38 },
  deckHero: { borderRadius: 22, minHeight: 188, padding: 22, justifyContent: 'flex-end', marginBottom: 16, overflow: 'hidden' },
  deckHeroIcon: { position: 'absolute', right: 20, top: 14, color: '#FFFFFF', opacity: 0.9, fontSize: 88 },
  deckHeroTitle: { color: palette.ink, fontSize: 29, lineHeight: 34, fontWeight: '700', letterSpacing: -1, marginTop: 5 },
  deckHeroMeta: { color: '#68736B', fontSize: 12, marginTop: 8 },
  deckActions: { flexDirection: 'row', gap: 10, marginBottom: 29 },
  actionButton: { minHeight: 48, borderRadius: 15, backgroundColor: palette.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 17 },
  actionButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  actionButtonLight: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: palette.line },
  actionButtonLightText: { color: palette.ink },
  pressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
  previewList: { gap: 10 },
  previewCard: { borderRadius: 17, backgroundColor: '#FFFFFF', padding: 15, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  previewNumber: { width: 30, height: 30, borderRadius: 10, backgroundColor: palette.background, alignItems: 'center', justifyContent: 'center' },
  previewNumberText: { color: palette.muted, fontSize: 9, fontWeight: '800' },
  previewCopy: { flex: 1 },
  previewQuestion: { color: palette.ink, fontSize: 14, fontWeight: '700', lineHeight: 20 },
  previewAnswer: { color: palette.muted, fontSize: 12, lineHeight: 18, marginTop: 5 },
  masteredDot: { color: palette.green, fontSize: 17, fontWeight: '800' },
  unmasteredDot: { color: '#CACCC6', fontSize: 20, lineHeight: 16 },
  emptyState: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 25, alignItems: 'center', marginTop: 5 },
  emptyIcon: { fontSize: 30, color: '#B4945F', marginBottom: 9 },
  emptyTitle: { color: palette.ink, fontSize: 17, fontWeight: '700' },
  emptyCopy: { color: palette.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 6, marginBottom: 19 },
  studyPage: { flex: 1, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 25 },
  studyHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 22 },
  studyHeaderCopy: { flex: 1, alignItems: 'center' },
  studyDeckTitle: { color: palette.ink, fontSize: 14, fontWeight: '700' },
  studyCounter: { color: palette.muted, fontSize: 9, fontWeight: '800', letterSpacing: 1.3, marginTop: 5 },
  progressTrack: { height: 5, borderRadius: 3, backgroundColor: '#E6E7E0', overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: palette.green, borderRadius: 3 },
  flashcard: { flex: 1, maxHeight: 460, minHeight: 330, marginTop: 26, borderRadius: 25, backgroundColor: '#FFFFFF', padding: 23, justifyContent: 'space-between', shadowColor: '#26332D', shadowOpacity: 0.06, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
  flashcardBack: { backgroundColor: '#F1F4EF' },
  flashcardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  flashcardTag: { color: palette.green, fontSize: 9, fontWeight: '800', letterSpacing: 1.6 },
  flashcardSpark: { fontSize: 21, color: '#B4945F' },
  flashcardText: { color: palette.ink, fontSize: 25, lineHeight: 34, fontWeight: '600', letterSpacing: -0.5, textAlign: 'center', paddingHorizontal: 5 },
  flashcardBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  flashcardHint: { color: '#A0A39D', fontSize: 11 },
  flashcardPage: { color: '#A0A39D', fontSize: 11, fontWeight: '700' },
  studyPrompt: { textAlign: 'center', color: palette.muted, fontSize: 12, marginTop: 20, marginBottom: 13 },
  ratingRow: { flexDirection: 'row', gap: 11 },
  ratingButton: { flex: 1, minHeight: 54, borderRadius: 15, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  againButton: { backgroundColor: '#F2E9DF' },
  knownButton: { backgroundColor: palette.green },
  ratingEmoji: { fontSize: 16, color: palette.ink },
  againText: { color: palette.ink, fontWeight: '700', fontSize: 12 },
  knownText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  completeWrap: { flex: 1, justifyContent: 'center', paddingHorizontal: 8 },
  completeIcon: { width: 64, height: 64, borderRadius: 22, backgroundColor: palette.paleGold, alignItems: 'center', justifyContent: 'center', marginBottom: 26 },
  completeIconText: { color: '#B4945F', fontSize: 33 },
  completeTitle: { color: palette.ink, fontSize: 38, lineHeight: 43, fontWeight: '600', letterSpacing: -1.4 },
  completeCopy: { color: palette.muted, fontSize: 14, lineHeight: 22, marginTop: 12, marginBottom: 26 },
  completeActions: { gap: 10 },
  progressTitle: { color: palette.ink, fontSize: 36, lineHeight: 41, fontWeight: '600', letterSpacing: -1.2, marginBottom: 20 },
  statsCard: { flexDirection: 'row', backgroundColor: palette.green, borderRadius: 21, paddingVertical: 22, marginBottom: 24, alignItems: 'center' },
  statBlock: { flex: 1, alignItems: 'center' },
  statNumber: { color: '#FFFFFF', fontSize: 32, fontWeight: '600', letterSpacing: -1 },
  statLabel: { color: '#DCE6DB', fontSize: 9, fontWeight: '800', letterSpacing: 1.2, marginTop: 5 },
  statDivider: { width: 1, height: 42, backgroundColor: '#78907B' },
  progressPanel: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 18 },
  progressPanelHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  progressPanelTitle: { color: palette.ink, fontSize: 15, fontWeight: '700' },
  progressPanelMeta: { color: palette.muted, fontSize: 11 },
  deckProgress: { marginBottom: 16 },
  deckProgressTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  deckProgressName: { color: palette.ink, fontSize: 12, fontWeight: '600' },
  deckProgressCount: { color: palette.muted, fontSize: 11 },
  progressNote: { backgroundColor: palette.paleGold, borderRadius: 17, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 11, marginTop: 15, marginBottom: 15 },
  errorText: { color: '#A3443F', fontSize: 12, lineHeight: 18, marginTop: 10 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalScrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(27, 35, 29, 0.35)' },
  modalSheet: { backgroundColor: palette.background, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 30 },
  modalHandle: { width: 38, height: 4, borderRadius: 2, backgroundColor: '#D7D9D2', alignSelf: 'center', marginBottom: 22 },
  modalHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 },
  modalTitle: { color: palette.ink, fontSize: 25, fontWeight: '700', letterSpacing: -0.6 },
  modalClose: { width: 34, height: 34, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  modalCloseText: { color: palette.ink, fontSize: 23, lineHeight: 27 },
  inputLabel: { color: palette.muted, fontSize: 9, fontWeight: '800', letterSpacing: 1.3, marginBottom: 8, marginTop: 3 },
  textInput: { minHeight: 49, borderRadius: 13, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: '#FFFFFF', color: palette.ink, fontSize: 14, marginBottom: 16, borderWidth: 1, borderColor: palette.line },
  multilineInput: { minHeight: 76, textAlignVertical: 'top' },
});
