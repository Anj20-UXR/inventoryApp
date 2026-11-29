import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TrainingItem, Ritual, NewTrainingInput } from '../services/storage/types';

const TRAINING_STORAGE_KEY = '@training_data_v1';
const RITUAL_STORAGE_KEY = '@ritual_data_v1';

interface TrainingContextType {
  trainings: TrainingItem[];
  rituals: Ritual[];
  isLoading: boolean;
  addTraining: (input: NewTrainingInput) => Promise<void>;
  addRitual: (name: string) => Promise<void>;
  logCompletion: (trainingId: string) => Promise<void>;
  deleteTraining: (trainingId: string) => Promise<void>; // <--- Added
}

const TrainingContext = createContext<TrainingContextType | undefined>(undefined);

export const TrainingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [trainings, setTrainings] = useState<TrainingItem[]>([]);
  const [rituals, setRituals] = useState<Ritual[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const storedTrainings = await AsyncStorage.getItem(TRAINING_STORAGE_KEY);
        const storedRituals = await AsyncStorage.getItem(RITUAL_STORAGE_KEY);

        setTrainings(storedTrainings != null ? JSON.parse(storedTrainings) : []);
        setRituals(storedRituals != null ? JSON.parse(storedRituals) : []);
      } catch (error) {
        console.error('Failed to load training/ritual data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, []);

  const addTraining = async (input: NewTrainingInput) => {
    const newTraining: TrainingItem = {
      ...input,
      id: `training_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      currentCompletions: 0,
      createdAt: new Date().toISOString(),
    };

    const updatedTrainings = [...trainings, newTraining];
    setTrainings(updatedTrainings);
    await AsyncStorage.setItem(TRAINING_STORAGE_KEY, JSON.stringify(updatedTrainings));
  };

  const addRitual = async (name: string) => {
    const newRitual: Ritual = { 
      id: `ritual_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`, 
      name 
    };
    const updatedRituals = [...rituals, newRitual];
    setRituals(updatedRituals);
    await AsyncStorage.setItem(RITUAL_STORAGE_KEY, JSON.stringify(updatedRituals));
  };

  const logCompletion = async (trainingId: string) => {
    const updatedTrainings = trainings.map((t) => {
      if (t.id === trainingId) {
        const maxGems = t.targetCompletions || 21;
        // Clamp currentCompletions so it never exceeds targetCompletions
        const newCompletions = Math.min(t.currentCompletions + 1, maxGems);
        return { ...t, currentCompletions: newCompletions };
      }
      return t;
    });

    setTrainings(updatedTrainings);
    await AsyncStorage.setItem(TRAINING_STORAGE_KEY, JSON.stringify(updatedTrainings));
  };

  // NEW: Delete training deed
  const deleteTraining = async (trainingId: string) => {
    const updatedTrainings = trainings.filter((t) => t.id !== trainingId);
    setTrainings(updatedTrainings);
    await AsyncStorage.setItem(TRAINING_STORAGE_KEY, JSON.stringify(updatedTrainings));
  };

  return (
    <TrainingContext.Provider
      value={{
        trainings,
        rituals,
        isLoading,
        addTraining,
        addRitual,
        logCompletion,
        deleteTraining,
      }}
    >
      {children}
    </TrainingContext.Provider>
  );
};

export const useTraining = () => {
  const context = useContext(TrainingContext);
  if (!context) {
    throw new Error('useTraining must be used within a TrainingProvider');
  }
  return context;
};