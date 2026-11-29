// app/index.js
import React, { useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  SafeAreaView, 
  ScrollView, 
  TouchableOpacity,
  StatusBar,
  Platform,
  Modal,
  TextInput
} from 'react-native';
import Svg, { Path, Circle, Polygon } from 'react-native-svg';
import { Themes } from '../src/constants/theme';
import CardSection from '../src/components/CardSection';
import DecorativeDivider from '../src/components/DecorativeDivider';
import { TrainingTab } from '../src/components/training/TrainingTab';

// 4-phase day breakdown
const DAY_SECTIONS = [
  {
    id: 'dawn',
    title: 'Dawn',
    symbol: '☼',
    timeRange: '06:00 - 12:00',
    count: '0 / 0',
    description: 'Morning intent, opening rituals, and priority focus items.',
    startHour: 6,
    endHour: 12,
  },
  {
    id: 'solar',
    title: 'Solar',
    symbol: '☉',
    timeRange: '12:00 - 18:00',
    count: '0 / 0',
    description: 'Afternoon deep work execution and energy tracking.',
    startHour: 12,
    endHour: 18,
  },
  {
    id: 'twilight',
    title: 'Twilight',
    symbol: '☽',
    timeRange: '18:00 - 22:00',
    count: '0 / 0',
    description: 'Evening reflection, wind-down tasks, and daily review.',
    startHour: 18,
    endHour: 22,
  },
  {
    id: 'night',
    title: 'Night',
    symbol: '☾',
    timeRange: '22:00 - 06:00',
    count: '0 / 0',
    description: 'Rest, dream log notes, and recovery metrics.',
    startHour: 22,
    endHour: 30, // 22:00 to 06:00 next day (8 hours span)
  },
];

const THEME_KEYS = ['obsidian', 'vellum', 'analogLight', 'analogDark'];

const getFormattedCurrentDate = () => {
  const today = new Date();
  const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
  return today.toLocaleDateString('en-GB', options);
};

// Helper to generate 15-minute incremental time slots for a given section
const generateTimeSlotsForSection = (sectionId) => {
  const section = DAY_SECTIONS.find((s) => s.id === sectionId) || DAY_SECTIONS[0];
  const slots = [];

  for (let h = section.startHour; h < section.endHour; h++) {
    for (let m = 0; m < 60; m += 15) {
      const displayHour = (h % 24) % 12 === 0 ? 12 : (h % 24) % 12;
      const period = (h % 24) >= 12 ? 'pm' : 'am';
      const formattedMinute = m === 0 ? '00' : m;
      const label = `${displayHour}:${formattedMinute}${period}`;

      // Calculate quadrant offset relative to section start
      const relativeQuadrants = (h - section.startHour) * 4 + m / 15;

      slots.push({
        label,
        startQuadrant: relativeQuadrants,
      });
    }
  }

  return slots;
};

export default function Page() {
  const [themeIndex, setThemeIndex] = useState(0);
  const [activeTab, setActiveTab] = useState('DAILY GRIMOIRE');
  
  // Deeds State
  const [deeds, setDeeds] = useState([
    {
      id: 'deed-1',
      sectionId: 'dawn',
      text: 'Morning Focus Task',
      completed: false,
      startQuadrant: 12, // 9:00 AM
      durationQuadrants: 2, // 30 mins
    },
  ]);

  // Modal State for "+ ADD DEED"
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [deedText, setDeedText] = useState('');
  const [selectedSection, setSelectedSection] = useState('dawn');
  const [selectedQuadrant, setSelectedQuadrant] = useState(0);
  const [selectedDuration, setSelectedDuration] = useState('30');

  const activeThemeKey = THEME_KEYS[themeIndex];
  const theme = Themes[activeThemeKey];

  const handleCycleTheme = () => {
    setThemeIndex((prevIndex) => (prevIndex + 1) % THEME_KEYS.length);
  };

  const handleSectionChange = (sectionId) => {
    setSelectedSection(sectionId);
    setSelectedQuadrant(0); // Reset slot to beginning of chosen section
  };

  // Open Modal
  const handleOpenAddModal = () => {
    setDeedText('');
    setSelectedSection('dawn');
    setSelectedQuadrant(0);
    setIsModalVisible(true);
  };

  // Submit Modal & Append Deed
  const handleCreateDeedFromModal = () => {
    if (!deedText.trim()) return;

    const durationMins = parseInt(selectedDuration, 10);
    const durationQuadrants = Math.max(1, Math.round(durationMins / 15));

    const newDeed = {
      id: `deed-${Date.now()}-${Math.random()}`,
      sectionId: selectedSection,
      text: deedText,
      completed: false,
      startQuadrant: selectedQuadrant,
      durationQuadrants: durationQuadrants,
    };

    setDeeds((prev) => [...prev, newDeed]);
    setIsModalVisible(false);
  };

  const currentDateString = getFormattedCurrentDate();
  const availableTimeSlots = generateTimeSlotsForSection(selectedSection);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.base }]}>
      <StatusBar 
        barStyle={activeThemeKey.includes('Dark') || activeThemeKey === 'obsidian' ? 'light-content' : 'dark-content'} 
        backgroundColor={theme.base}
      />
      
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        
        {/* --- 1. TOP BANNER --- */}
        <View style={[styles.bannerBorder, { borderColor: theme.accent }]}>
          <Svg height="60" width="100%" viewBox="0 0 320 60">
            <Path d="M 160 6 V 14 M 156 10 H 164" stroke={theme.accent} strokeWidth="1.5" />
            <Path d="M 40 42 Q 160 10 280 42" fill="none" stroke={theme.accent} strokeWidth="1.5" />
            <Polygon points="50,22 55,27 50,32 45,27" fill="#8B263E" />
            <Polygon points="65,24 70,29 65,34 60,29" fill="#4E7C59" />
            <Polygon points="80,22 85,27 80,32 75,27" fill="#3B5998" />
            <Polygon points="148,15 158,25 138,25" fill="#5C3D75" />
            <Circle cx="160" cy="28" r="9" fill={theme.accent} />
            <Circle cx="164" cy="26" r="8" fill={theme.base} />
            <Polygon points="160,35 150,45 160,55" fill="#5C3D75" />
            <Polygon points="240,22 245,27 240,32 235,27" fill="#4E7C59" />
            <Polygon points="255,24 260,29 255,34 250,29" fill="#8B263E" />
            <Polygon points="270,22 275,27 270,32 265,27" fill="#3B5998" />
          </Svg>
        </View>

        {/* --- 2. HEADER --- */}
        <View style={styles.headerContainer}>
          <Text style={[
            styles.appTitle, 
            { color: theme.textPrimary, fontFamily: theme.fontTitle, fontSize: theme.titleSize ? theme.titleSize * 1.3 : 32 }
          ]}>
            The Daily Grimoire
          </Text>
          <Text style={[styles.subtitle, { color: theme.accent, fontFamily: theme.fontSubtitle }]}>
            A  CHRONICLE  OF  HOURS  &  DEEDS
          </Text>
          <Text style={[styles.subSigil, { color: theme.accent }]}>✧   ✧   ✧</Text>
        </View>

        {/* --- 3. MAIN CARD --- */}
        <View style={[styles.mainPaperCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          
          {/* TAB NAVIGATION BAR */}
          <View style={styles.tabContainer}>
            {['DAILY GRIMOIRE', 'TRAINING', 'QUESTS', 'LEVEL UP'].map((tab) => {
              const isActive = activeTab === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  onPress={() => setActiveTab(tab)}
                  style={[
                    styles.tabButton,
                    isActive && { backgroundColor: theme.accent, borderColor: theme.accent }
                  ]}
                >
                  <Text style={[styles.tabText, { color: isActive ? theme.accentText : theme.textSecondary, fontFamily: theme.fontSubtitle }]}>
                    {tab}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* DYNAMIC TAB VIEW CONTENT */}
          {activeTab === 'DAILY GRIMOIRE' && (
            <>
              <View style={styles.dateRow}>
                <Text style={[styles.dayLabel, { color: theme.textSecondary, fontFamily: theme.fontSubtitle }]}>
                  DAY :
                </Text>
                <Text style={[styles.dateText, { color: theme.textPrimary, fontFamily: theme.fontTitle || theme.fontSubtitle }]}>
                  {currentDateString}
                </Text>
              </View>

              <View style={styles.actionsRow}>
                <TouchableOpacity 
                  style={[styles.actionBtn, { borderColor: theme.border }]}
                  onPress={handleOpenAddModal}
                >
                  <Text style={[styles.actionBtnText, { color: theme.textPrimary, fontFamily: theme.fontSubtitle }]}>
                    + ADD DEED
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity style={[styles.actionBtn, styles.flexBtn, { borderColor: theme.border }]}>
                  <Text style={[styles.actionBtnText, { color: theme.textSecondary, fontFamily: theme.fontSubtitle }]} numberOfLines={1}>
                    ● NOT CONFIGURED — CLI...
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: theme.accent }]}>
                  <Text style={[styles.actionBtnText, { color: theme.accentText, fontFamily: theme.fontSubtitle }]}>
                    SAVE & SYNC
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.cardsList}>
                {DAY_SECTIONS.map((section) => (
                  <CardSection 
                    key={section.id} 
                    item={section} 
                    theme={theme} 
                    deeds={deeds}
                    setDeeds={setDeeds}
                  />
                ))}
              </View>
            </>
          )}

          {activeTab === 'TRAINING' && (
            <TrainingTab theme={theme} />
          )}

          {activeTab === 'QUESTS' && (
            <View style={styles.placeholderContainer}>
              <Text style={[styles.placeholderText, { color: theme.textSecondary, fontFamily: theme.fontSubtitle }]}>
                ✦ Quests view coming soon ✦
              </Text>
            </View>
          )}

          {activeTab === 'LEVEL UP' && (
            <View style={styles.placeholderContainer}>
              <Text style={[styles.placeholderText, { color: theme.textSecondary, fontFamily: theme.fontSubtitle }]}>
                ✦ Level Up view coming soon ✦
              </Text>
            </View>
          )}

          <DecorativeDivider theme={theme} />
        </View>

        <TouchableOpacity 
          style={[styles.floatingThemeBtn, { backgroundColor: theme.accent }]}
          onPress={handleCycleTheme}
        >
          <Text style={[styles.floatingThemeText, { color: theme.accentText }]}>
            THEME: {theme.name}
          </Text>
        </TouchableOpacity>

      </ScrollView>

      {/* --- ADD DEED MODAL --- */}
      <Modal visible={isModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { backgroundColor: theme.surface, borderColor: theme.accent }]}>
            <Text style={[styles.modalTitle, { color: theme.textPrimary, fontFamily: theme.fontTitle }]}>
              Record New Deed
            </Text>

            <TextInput
              style={[styles.modalInput, { color: theme.textPrimary, borderColor: theme.border, backgroundColor: theme.base }]}
              placeholder="What deed shall be recorded?..."
              placeholderTextColor={theme.textSecondary + '80'}
              value={deedText}
              onChangeText={setDeedText}
              autoFocus
            />

            {/* Step 1: Select Phase */}
            <Text style={[styles.modalLabel, { color: theme.textSecondary }]}>1. Select Phase:</Text>
            <View style={styles.chipRow}>
              {['dawn', 'solar', 'twilight', 'night'].map((sec) => (
                <TouchableOpacity
                  key={sec}
                  onPress={() => handleSectionChange(sec)}
                  style={[
                    styles.chip,
                    { borderColor: theme.border },
                    selectedSection === sec && { backgroundColor: theme.accent }
                  ]}
                >
                  <Text style={[styles.chipText, { color: selectedSection === sec ? theme.accentText : theme.textPrimary }]}>
                    {sec.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Step 2: Dynamically Rendered 15-minute Time Windows */}
            <Text style={[styles.modalLabel, { color: theme.textSecondary }]}>
              2. Select Start Time ({selectedSection.toUpperCase()}):
            </Text>
            <ScrollView style={styles.timeSlotsScroll} nestedScrollEnabled showsVerticalScrollIndicator={true}>
              <View style={styles.chipRow}>
                {availableTimeSlots.map((slot) => (
                  <TouchableOpacity
                    key={slot.startQuadrant}
                    onPress={() => setSelectedQuadrant(slot.startQuadrant)}
                    style={[
                      styles.miniChip,
                      { borderColor: theme.border },
                      selectedQuadrant === slot.startQuadrant && { backgroundColor: theme.accent }
                    ]}
                  >
                    <Text style={[styles.chipText, { color: selectedQuadrant === slot.startQuadrant ? theme.accentText : theme.textPrimary }]}>
                      {slot.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            {/* Step 3: Select Duration */}
            <Text style={[styles.modalLabel, { color: theme.textSecondary, marginTop: 8 }]}>3. Select Duration:</Text>
            <View style={styles.chipRow}>
              {['15', '30', '45', '60', '90', '120'].map((dur) => (
                <TouchableOpacity
                  key={dur}
                  onPress={() => setSelectedDuration(dur)}
                  style={[
                    styles.miniChip,
                    { borderColor: theme.border },
                    selectedDuration === dur && { backgroundColor: theme.accent }
                  ]}
                >
                  <Text style={[styles.chipText, { color: selectedDuration === dur ? theme.accentText : theme.textPrimary }]}>
                    {dur} mins
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Actions */}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, { borderColor: theme.border }]}
                onPress={() => setIsModalVisible(false)}
              >
                <Text style={[styles.modalBtnText, { color: theme.textSecondary }]}>CANCEL</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalBtn, { backgroundColor: theme.accent }]}
                onPress={handleCreateDeedFromModal}
              >
                <Text style={[styles.modalBtnText, { color: theme.accentText }]}>CREATE DEED</Text>
              </TouchableOpacity>
            </View>

          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 20 : 0,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  bannerBorder: {
    borderWidth: 1,
    borderRadius: 6,
    padding: 4,
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  appTitle: {
    textAlign: 'center',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  subSigil: {
    fontSize: 10,
    letterSpacing: 4,
  },
  mainPaperCard: {
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 12,
  },
  tabContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  tabButton: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  tabText: {
    fontSize: 10,
    fontWeight: '700',
  },
  dateRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  dayLabel: {
    fontSize: 12,
    marginRight: 6,
  },
  dateText: {
    fontSize: 14,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    gap: 6,
  },
  actionBtn: {
    borderWidth: 1,
    borderRadius: 6,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexBtn: {
    flex: 1,
  },
  actionBtnText: {
    fontSize: 10,
    fontWeight: '700',
  },
  cardsList: {
    marginTop: 10,
  },
  placeholderContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    fontSize: 12,
    letterSpacing: 1,
  },
  floatingThemeBtn: {
    marginTop: 20,
    alignSelf: 'center',
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  floatingThemeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalBox: {
    width: '100%',
    maxHeight: '85%',
    borderRadius: 12,
    borderWidth: 1.5,
    padding: 16,
  },
  modalTitle: {
    fontSize: 18,
    marginBottom: 12,
    textAlign: 'center',
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    marginBottom: 12,
  },
  modalLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 6,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  chip: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 6,
    borderWidth: 1,
  },
  miniChip: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 4,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  timeSlotsScroll: {
    maxHeight: 120,
    marginVertical: 4,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 12,
  },
  modalBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 6,
    borderWidth: 1,
  },
  modalBtnText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
});