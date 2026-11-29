import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { useTraining } from '../../context/TrainingContext';
import { TrainingFrequency } from '../../services/storage/types';
import { Themes, TextStyles, getTheme } from '../../constants/theme';

interface TrainingTabProps {
  theme?: keyof typeof Themes | typeof Themes[keyof typeof Themes];
}

export const TrainingTab: React.FC<TrainingTabProps> = ({ theme: themeProp }) => {
  const { 
    trainings = [], 
    addTraining, 
    logCompletion, 
    deleteTraining, 
    isLoading 
  } = useTraining();

  const activeTheme = getTheme(themeProp);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [name, setName] = useState('');
  
  // Store as string so the user can backspace completely to an empty string
  const [milestoneGoal, setMilestoneGoal] = useState('21');
  
  const [selectedRitualId, setSelectedRitualId] = useState('');
  const [frequency] = useState<TrainingFrequency>('daily');
  const [timesPerPeriod] = useState(1);
  const [selectedDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 0]);

  // Validation Logic
  const parsedGoal = Number(milestoneGoal);
  const isValidGoal = Number.isInteger(parsedGoal) && parsedGoal > 0;
  const isFormValid = name.trim().length > 0 && isValidGoal;

  const handleCreateTraining = () => {
    if (!isFormValid) return;

    addTraining({
      name,
      targetCompletions: parsedGoal,
      ritualId: selectedRitualId || undefined,
      frequency,
      timesPerPeriod,
      weekdays: selectedDays,
    });

    setName('');
    setMilestoneGoal('21');
    setSelectedRitualId('');
    setIsFormOpen(false);
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="small" color={activeTheme.accent} />
        <Text style={[TextStyles.caption, { color: activeTheme.textSecondary, marginTop: 8 }]}>
          Loading rites...
        </Text>
      </View>
    );
  }

  const activeTrainings = trainings || [];

  return (
    <View style={styles.container}>
      {/* Toggle Form Button */}
      <TouchableOpacity 
        style={[styles.toggleFormBtn, { borderColor: activeTheme.border, backgroundColor: activeTheme.surface }]} 
        onPress={() => setIsFormOpen(!isFormOpen)}
      >
        <Text 
          style={[
            TextStyles.label, 
            { 
              color: activeTheme.accent, 
              textAlign: 'center',
              fontFamily: activeTheme.fontSubtitle || TextStyles.label.fontFamily,
              textTransform: activeTheme.titleTransform === 'uppercase' ? 'uppercase' : 'none',
            }
          ]}
        >
          {isFormOpen ? '▾ CLOSE FORM' : '+ ADD A TRAINING ▾'}
        </Text>
      </TouchableOpacity>

      {/* Add Training Form */}
      {isFormOpen && (
        <View style={[styles.formCard, { backgroundColor: activeTheme.surface, borderColor: activeTheme.cardBorder }]}>
          <Text 
            style={[
              TextStyles.label, 
              { 
                color: activeTheme.textSecondary, 
                marginBottom: 4,
                fontFamily: activeTheme.fontSubtitle || TextStyles.label.fontFamily,
              }
            ]}
          >
            Training Name
          </Text>
          <TextInput
            style={[
              TextStyles.bodySmall, 
              styles.input, 
              { borderColor: activeTheme.border, color: activeTheme.textPrimary, backgroundColor: activeTheme.base }
            ]}
            placeholder="Morning stretch..."
            placeholderTextColor={activeTheme.textSecondary}
            value={name}
            onChangeText={setName}
          />

          <Text 
            style={[
              TextStyles.label, 
              { 
                color: activeTheme.textSecondary, 
                marginBottom: 4,
                fontFamily: activeTheme.fontSubtitle || TextStyles.label.fontFamily,
              }
            ]}
          >
            Milestone Goal (Gems)
          </Text>
          <TextInput
            style={[
              TextStyles.bodySmall, 
              styles.input, 
              { borderColor: activeTheme.border, color: activeTheme.textPrimary, backgroundColor: activeTheme.base }
            ]}
            keyboardType="numeric"
            placeholder="e.g. 21"
            placeholderTextColor={activeTheme.textSecondary}
            value={milestoneGoal}
            onChangeText={(val) => setMilestoneGoal(val.replace(/[^0-9]/g, ''))} // Restricts non-numeric chars
          />

          {/* Submit Button with Disabled State */}
          <TouchableOpacity 
            style={[
              styles.submitBtn, 
              { 
                backgroundColor: isFormValid ? activeTheme.accent : activeTheme.border,
                opacity: isFormValid ? 1 : 0.4,
              }
            ]} 
            onPress={handleCreateTraining}
            disabled={!isFormValid}
          >
            <Text 
              style={[
                TextStyles.label, 
                { color: isFormValid ? activeTheme.accentText : activeTheme.textSecondary }
              ]}
            >
              + CREATE TRAINING
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Section Header */}
      <Text 
        style={[
          TextStyles.label, 
          { 
            color: activeTheme.textSecondary, 
            marginVertical: 10,
            fontFamily: activeTheme.fontSubtitle || TextStyles.label.fontFamily,
            textTransform: activeTheme.titleTransform === 'uppercase' ? 'uppercase' : 'none',
          }
        ]}
      >
        Active Mandatory Rites ({activeTrainings.length})
      </Text>

      {/* Rites List */}
      {activeTrainings.length === 0 ? (
        <Text style={[TextStyles.caption, styles.emptyText, { color: activeTheme.textSecondary }]}>
          No mandatory rites configured yet.
        </Text>
      ) : (
        activeTrainings.map((t) => {
          const maxGems = t.targetCompletions || 21;
          const isMaxedOut = t.currentCompletions >= maxGems;

          return (
            <View 
              key={t.id} 
              style={[
                styles.trainingCard, 
                { 
                  backgroundColor: activeTheme.cardBackground, 
                  borderColor: activeTheme.cardBorder 
                }
              ]}
            >
              <View style={{ flex: 1, paddingRight: 8 }}>
                <View style={styles.cardHeaderRow}>
                  <Text 
                    style={[
                      TextStyles.body, 
                      { 
                        color: activeTheme.cardTitle, 
                        fontFamily: activeTheme.fontTitle || TextStyles.body.fontFamily,
                        fontSize: 18,
                      }
                    ]}
                  >
                    {t.name}
                  </Text>
                  
                  {/* Delete Button */}
                  <TouchableOpacity 
                    onPress={() => deleteTraining(t.id)}
                    style={styles.deleteBtn}
                  >
                    <Text style={{ color: activeTheme.textSecondary, fontSize: 16, fontWeight: 'bold' }}>
                      ✕
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text 
                  style={[
                    TextStyles.caption, 
                    { 
                      color: activeTheme.accent, 
                      marginTop: 2,
                      fontFamily: activeTheme.fontSubtitle || TextStyles.caption.fontFamily,
                    }
                  ]}
                >
                  Gems: {t.currentCompletions} / {maxGems}
                </Text>
              </View>

              <TouchableOpacity 
                style={[
                  styles.logBtn, 
                  { 
                    borderColor: activeTheme.cardBorder, 
                    backgroundColor: activeTheme.surface,
                    opacity: isMaxedOut ? 0.5 : 1,
                  }
                ]} 
                onPress={() => logCompletion(t.id)}
                disabled={isMaxedOut}
              >
                <Text 
                  style={[
                    TextStyles.label, 
                    { 
                      color: activeTheme.textPrimary,
                      fontFamily: activeTheme.fontSubtitle || TextStyles.label.fontFamily,
                    }
                  ]}
                >
                  {isMaxedOut ? 'Completed' : 'Log Deed (+1)'}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { paddingVertical: 10 },
  centerContainer: { padding: 20, alignItems: 'center' },
  toggleFormBtn: { padding: 10, borderWidth: 1, borderRadius: 6, marginBottom: 12 },
  formCard: { padding: 12, borderWidth: 1, borderRadius: 8, marginBottom: 16 },
  input: { borderWidth: 1, borderRadius: 4, padding: 8, marginBottom: 12 },
  submitBtn: { padding: 10, borderRadius: 6, alignItems: 'center', marginTop: 6 },
  emptyText: { fontStyle: 'italic', textAlign: 'center', marginVertical: 12 },
  trainingCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderWidth: 1, borderRadius: 6, marginBottom: 8 },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  deleteBtn: { paddingHorizontal: 6, paddingVertical: 2 },
  logBtn: { borderWidth: 1, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 4 },
});