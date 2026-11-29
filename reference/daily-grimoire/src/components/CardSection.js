// src/components/CardSection.js
import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  PanResponder,
  Animated,
  Keyboard,
} from 'react-native';

const QUADRANT_HEIGHT = 20; // 15 mins = 20px
const HOUR_HEIGHT = QUADRANT_HEIGHT * 4; // 1 hour = 80px

const GET_HOURS_FOR_SECTION = (sectionId) => {
  switch (sectionId) {
    case 'dawn':
      return [6, 7, 8, 9, 10, 11];
    case 'solar':
      return [12, 13, 14, 15, 16, 17];
    case 'twilight':
      return [18, 19, 20, 21];
    case 'night':
      return [22, 23, 0, 1, 2, 3, 4, 5];
    default:
      return [];
  }
};

const formatHourLabel = (hour) => {
  if (hour === 0) return '12am';
  if (hour === 12) return '12pm';
  if (hour > 12) return `${hour - 12}pm`;
  return `${hour}am`;
};

const formatTimeLabel = (startHour, offsetQuadrants, durationQuadrants) => {
  const totalMinutesStart = startHour * 60 + offsetQuadrants * 15;
  const totalMinutesEnd = totalMinutesStart + durationQuadrants * 15;

  const getLabel = (totalMins) => {
    let h = Math.floor(totalMins / 60) % 24;
    let m = totalMins % 60;
    const period = h >= 12 ? 'pm' : 'am';
    let displayH = h % 12 === 0 ? 12 : h % 12;
    let displayM = m === 0 ? '00' : m < 10 ? `0${m}` : m;
    return `${displayH}:${displayM}${period}`;
  };

  return `${getLabel(totalMinutesStart)} – ${getLabel(totalMinutesEnd)}`;
};

/**
 * Calculates column layouts for overlapping cards so they lay side-by-side.
 */
const calculateOverlappingColumns = (deeds) => {
  if (!deeds || deeds.length === 0) return [];

  const sorted = [...deeds]
    .map((d, index) => ({
      ...d,
      originalIndex: index,
      endQuadrant: d.startQuadrant + d.durationQuadrants,
    }))
    .sort((a, b) => {
      if (a.startQuadrant !== b.startQuadrant) {
        return a.startQuadrant - b.startQuadrant;
      }
      return b.durationQuadrants - a.durationQuadrants;
    });

  const columns = [];

  sorted.forEach((deed) => {
    let placed = false;
    for (let i = 0; i < columns.length; i++) {
      const lastInCol = columns[i][columns[i].length - 1];
      if (deed.startQuadrant >= lastInCol.endQuadrant) {
        columns[i].push(deed);
        deed.colIndex = i;
        placed = true;
        break;
      }
    }
    if (!placed) {
      deed.colIndex = columns.length;
      columns.push([deed]);
    }
  });

  return sorted.map((deed) => {
    const overlapping = sorted.filter(
      (other) =>
        deed.startQuadrant < other.endQuadrant &&
        deed.endQuadrant > other.startQuadrant
    );
    const maxCols = Math.max(...overlapping.map((o) => o.colIndex)) + 1;

    return {
      ...deed,
      totalCols: maxCols,
    };
  });
};

function ResizableDeedCard({
  deed,
  onUpdate,
  onDelete,
  startHour,
  theme,
  bodyFont,
  isFocused,
  onFocus,
  onBlur,
}) {
  const initialTop = deed.startQuadrant * QUADRANT_HEIGHT;
  const initialHeight = deed.durationQuadrants * QUADRANT_HEIGHT;

  const panY = useRef(new Animated.Value(initialTop)).current;
  const heightAnim = useRef(new Animated.Value(initialHeight)).current;

  const currentTop = useRef(initialTop);
  const currentHeight = useRef(initialHeight);

  useEffect(() => {
    const newTop = deed.startQuadrant * QUADRANT_HEIGHT;
    const newHeight = deed.durationQuadrants * QUADRANT_HEIGHT;

    panY.setValue(newTop);
    heightAnim.setValue(newHeight);

    currentTop.current = newTop;
    currentHeight.current = newHeight;
  }, [deed.startQuadrant, deed.durationQuadrants]);

  const dragPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !isFocused, // Prevent drag while typing
      onPanResponderGrant: () => {
        panY.setOffset(currentTop.current);
        panY.setValue(0);
      },
      onPanResponderMove: (_, gestureState) => {
        panY.setValue(gestureState.dy);
      },
      onPanResponderRelease: (_, gestureState) => {
        panY.flattenOffset();
        const rawTop = currentTop.current + gestureState.dy;

        const snappedQuadrant = Math.max(0, Math.round(rawTop / QUADRANT_HEIGHT));
        const snappedTop = snappedQuadrant * QUADRANT_HEIGHT;

        currentTop.current = snappedTop;
        Animated.spring(panY, {
          toValue: snappedTop,
          useNativeDriver: false,
        }).start();

        onUpdate({
          ...deed,
          startQuadrant: snappedQuadrant,
        });
      },
    })
  ).current;

  const resizePanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !isFocused,
      onPanResponderGrant: () => {
        heightAnim.setOffset(currentHeight.current);
        heightAnim.setValue(0);
      },
      onPanResponderMove: (_, gestureState) => {
        heightAnim.setValue(gestureState.dy);
      },
      onPanResponderRelease: (_, gestureState) => {
        heightAnim.flattenOffset();
        const rawHeight = currentHeight.current + gestureState.dy;

        const snappedDurationQuadrants = Math.max(
          1,
          Math.round(rawHeight / QUADRANT_HEIGHT)
        );
        const snappedHeight = snappedDurationQuadrants * QUADRANT_HEIGHT;

        currentHeight.current = snappedHeight;
        Animated.spring(heightAnim, {
          toValue: snappedHeight,
          useNativeDriver: false,
        }).start();

        onUpdate({
          ...deed,
          durationQuadrants: snappedDurationQuadrants,
        });
      },
    })
  ).current;

  // Column geometry calculations
  const totalCols = deed.totalCols || 1;
  const colIndex = deed.colIndex || 0;

  const colWidthPct = 100 / totalCols;
  const leftPct = colIndex * colWidthPct;

  const maxLinesOnCompact = Math.max(1, Math.floor(deed.durationQuadrants * 0.8));

  const handleDonePress = () => {
    Keyboard.dismiss();
    onBlur();
  };

  return (
    <Animated.View
      style={[
        styles.deedCardAnimated,
        {
          top: panY,
          height: isFocused ? 'auto' : heightAnim,
          minHeight: heightAnim,
          left: isFocused ? '0%' : `${leftPct}%`,
          width: isFocused ? '100%' : `${colWidthPct}%`,
          zIndex: isFocused ? 999 : 1,
          backgroundColor: theme.surface,
          borderColor: isFocused ? theme.accent : deed.text ? theme.accent : theme.border,
          borderWidth: isFocused ? 1.5 : 1,
          opacity: deed.completed ? 0.6 : 1,
          elevation: isFocused ? 8 : 2,
          shadowOpacity: isFocused ? 0.35 : 0.15,
        },
      ]}
    >
      <View style={styles.deedContentRow} {...dragPanResponder.panHandlers}>
        <TouchableOpacity
          onPress={() => onUpdate({ ...deed, completed: !deed.completed })}
          style={[
            styles.checkbox,
            {
              borderColor: theme.textSecondary,
              backgroundColor: deed.completed ? theme.accent : 'transparent',
            },
          ]}
        >
          {deed.completed && (
            <Text style={[styles.checkMark, { color: theme.accentText }]}>✓</Text>
          )}
        </TouchableOpacity>

        <TextInput
          style={[
            styles.textInput,
            {
              color: theme.textPrimary,
              fontFamily: bodyFont,
              fontSize: deed.durationQuadrants === 1 && !isFocused ? 10 : 11,
              textDecorationLine: deed.completed ? 'line-through' : 'none',
            },
          ]}
          placeholder="Record deed..."
          placeholderTextColor={theme.textSecondary + '80'}
          value={deed.text}
          onChangeText={(text) => onUpdate({ ...deed, text })}
          onFocus={() => onFocus(deed.id)}
          onBlur={onBlur}
          multiline={isFocused}
          numberOfLines={isFocused ? undefined : maxLinesOnCompact}
          returnKeyType="done"
          onSubmitEditing={handleDonePress}
        />

        {(totalCols === 1 || isFocused) && (
          <Text style={[styles.deedTime, { color: theme.textSecondary, fontFamily: theme.fontSubtitle }]}>
            {formatTimeLabel(startHour, deed.startQuadrant, deed.durationQuadrants)}
          </Text>
        )}

        {/* Action Buttons: Explicit Done button when expanded */}
        {isFocused ? (
          <TouchableOpacity
            onPress={handleDonePress}
            style={[styles.doneBtn, { backgroundColor: theme.accent }]}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={[styles.doneBtnText, { color: theme.accentText || theme.base }]}>✓</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => onDelete(deed.id)}
            style={styles.deleteBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={[styles.deleteBtnText, { color: theme.textSecondary }]}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.resizeHandle} {...resizePanResponder.panHandlers}>
        <View style={[styles.resizeHandleBar, { backgroundColor: theme.border }]} />
      </View>
    </Animated.View>
  );
}

export default function CardSection({ item, theme, deeds = [], setDeeds }) {
  const [isOpen, setIsOpen] = useState(item.id === 'dawn');
  const [showInfo, setShowInfo] = useState(false);
  const [focusedDeedId, setFocusedDeedId] = useState(null);

  const hours = GET_HOURS_FOR_SECTION(item.id);
  const startHour = hours[0] || 0;
  const bodyFont = theme.fontBody || theme.fontSubtitle || 'Spectral';

  const handleAddDeedAtQuadrant = (quadrantIndex) => {
    const newDeed = {
      id: `deed-${Date.now()}-${Math.random()}`,
      sectionId: item.id,
      text: '',
      completed: false,
      startQuadrant: quadrantIndex,
      durationQuadrants: 2,
    };
    setDeeds((prev) => [...prev, newDeed]);
    setFocusedDeedId(newDeed.id);
  };

  const updateDeed = (updatedDeed) => {
    setDeeds((prev) =>
      prev.map((d) => (d.id === updatedDeed.id ? updatedDeed : d))
    );
  };

  const deleteDeed = (deedId) => {
    setDeeds((prev) => prev.filter((d) => d.id !== deedId));
    if (focusedDeedId === deedId) setFocusedDeedId(null);
  };

  const sectionDeeds = deeds.filter((d) => d.sectionId === item.id);
  const laidOutDeeds = calculateOverlappingColumns(sectionDeeds);

  return (
    <View style={styles.sectionWrapper}>
      {/* Header */}
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => setIsOpen(!isOpen)}
        style={[styles.headerCard, { backgroundColor: theme.surface, borderColor: theme.border }]}
      >
        <View style={styles.leftRow}>
          <Text style={[styles.caret, { color: theme.accent }]}>
            {isOpen ? '▾' : '▸'}
          </Text>
          <View style={[styles.symbolBadge, { backgroundColor: theme.accent }]}>
            <Text style={[styles.symbolText, { color: theme.base }]}>{item.symbol}</Text>
          </View>
          <View style={styles.titleGroup}>
            <Text style={[styles.sectionTitle, { color: theme.textPrimary, fontFamily: theme.fontTitle }]}>
              {item.title}
            </Text>
            <Text style={[styles.timeRange, { color: theme.textSecondary, fontFamily: theme.fontSubtitle }]}>
              {item.timeRange}
            </Text>
          </View>
        </View>

        <View style={styles.rightRow}>
          <TouchableOpacity
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={() => setShowInfo(!showInfo)}
            style={[styles.infoBtn, { borderColor: theme.border }]}
          >
            <Text style={[styles.infoBtnText, { color: theme.textSecondary }]}>ⓘ</Text>
          </TouchableOpacity>
          <Text style={[styles.countText, { color: theme.textSecondary, fontFamily: theme.fontSubtitle }]}>
            {sectionDeeds.length} / 0
          </Text>
        </View>
      </TouchableOpacity>

      {showInfo && (
        <View style={[styles.infoBox, { backgroundColor: theme.base, borderColor: theme.border }]}>
          <Text style={[styles.infoText, { color: theme.textSecondary, fontFamily: bodyFont }]}>
            {item.description}
          </Text>
        </View>
      )}

      {/* Grid */}
      {isOpen && (
        <View style={styles.dropdownBody}>
          <View style={styles.timelineContainer}>
            {hours.map((hour, hourIdx) => (
              <View key={hour} style={styles.hourBlock}>
                <View style={styles.hourHeader}>
                  <Text style={[styles.hourLabel, { color: theme.textSecondary, fontFamily: theme.fontSubtitle }]}>
                    {formatHourLabel(hour)}
                  </Text>
                  <TouchableOpacity
                    style={styles.gridLineSlot}
                    onPress={() => handleAddDeedAtQuadrant(hourIdx * 4)}
                  >
                    <View style={[styles.gridLine, { borderColor: theme.border }]} />
                  </TouchableOpacity>
                </View>

                <View style={styles.quadrantsGroup}>
                  {[1, 2, 3].map((quad) => (
                    <TouchableOpacity
                      key={quad}
                      style={styles.quadrantSlot}
                      onPress={() => handleAddDeedAtQuadrant(hourIdx * 4 + quad)}
                    >
                      <View style={[styles.quadrantLine, { borderColor: theme.border }]} />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ))}

            {/* Side-by-Side Deeds Overlay Layer */}
            <View style={styles.deedsOverlayLayer} pointerEvents="box-none">
              {laidOutDeeds.map((deed) => (
                <ResizableDeedCard
                  key={deed.id}
                  deed={deed}
                  startHour={startHour}
                  onUpdate={updateDeed}
                  onDelete={deleteDeed}
                  theme={theme}
                  bodyFont={bodyFont}
                  isFocused={focusedDeedId === deed.id}
                  onFocus={(id) => setFocusedDeedId(id)}
                  onBlur={() => setFocusedDeedId(null)}
                />
              ))}
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionWrapper: {
    marginBottom: 10,
  },
  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  caret: {
    fontSize: 14,
    fontWeight: 'bold',
    width: 12,
  },
  symbolBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  symbolText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  titleGroup: {
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 18,
    lineHeight: 20,
  },
  timeRange: {
    fontSize: 8.5,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  infoBtn: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBtnText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  countText: {
    fontSize: 11,
  },
  infoBox: {
    marginTop: 4,
    padding: 8,
    borderRadius: 6,
    borderWidth: 1,
  },
  infoText: {
    fontSize: 10,
    fontStyle: 'italic',
  },
  dropdownBody: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  timelineContainer: {
    position: 'relative',
  },
  hourBlock: {
    height: HOUR_HEIGHT,
  },
  hourHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    height: QUADRANT_HEIGHT,
    gap: 8,
  },
  hourLabel: {
    fontSize: 11,
    width: 32,
  },
  gridLineSlot: {
    flex: 1,
    height: QUADRANT_HEIGHT,
    justifyContent: 'center',
  },
  gridLine: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    opacity: 0.5,
  },
  quadrantsGroup: {
    marginLeft: 40,
    height: QUADRANT_HEIGHT * 3,
    justifyContent: 'space-around',
  },
  quadrantSlot: {
    height: QUADRANT_HEIGHT,
    justifyContent: 'center',
  },
  quadrantLine: {
    borderBottomWidth: 1,
    borderStyle: 'dotted',
    opacity: 0.2,
  },
  deedsOverlayLayer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 40,
    right: 0,
  },
  deedCardAnimated: {
    position: 'absolute',
    borderRadius: 6,
    justifyContent: 'space-between',
    paddingRight: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 3,
  },
  deedContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingTop: 4,
    gap: 4,
  },
  checkbox: {
    width: 13,
    height: 13,
    borderWidth: 1,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: {
    fontSize: 9,
    fontWeight: 'bold',
    lineHeight: 11,
  },
  textInput: {
    flex: 1,
    paddingVertical: 0,
  },
  deedTime: {
    fontSize: 8,
  },
  doneBtn: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 2,
  },
  doneBtnText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  deleteBtn: {
    paddingHorizontal: 2,
  },
  deleteBtnText: {
    fontSize: 9,
    opacity: 0.6,
  },
  resizeHandle: {
    height: 10,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resizeHandleBar: {
    width: 20,
    height: 3,
    borderRadius: 1.5,
    opacity: 0.6,
  },
});