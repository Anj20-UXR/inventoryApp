// src/services/storage/types.ts

export type TrainingFrequency = 'daily' | 'weekly' | 'monthly';

export interface Training {
  id: string;
  name: string;
  frequency: TrainingFrequency;
  targetCompletions: number;
  currentCompletions: number;
  createdAt: string;
  ritualId?: string;
  timesPerPeriod?: number;
  weekdays?: number[];
}

export type TrainingItem = Training;

export interface Ritual {
  id: string;
  name: string;
}

export type NewTrainingInput = Omit<Training, 'id' | 'createdAt' | 'currentCompletions'>;

export interface StorageAdapter {
  getTrainings(): Promise<Training[]>;
  saveTraining(input: NewTrainingInput): Promise<Training>;
  logCompletion(trainingId: string): Promise<Training>;
  deleteTraining(trainingId: string): Promise<void>; // <--- Add this
  getRituals(): Promise<Ritual[]>;
  saveRitual(name: string): Promise<Ritual>;
}