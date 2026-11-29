// src/services/storage/LocalStorageAdapter.ts
import { StorageAdapter, Ritual, NewTrainingInput } from './types';
import { Training } from './types';

const TRAININGS_KEY = 'believe5_trainings';
const RITUALS_KEY = 'believe5_rituals';

export class LocalStorageAdapter implements StorageAdapter {
  async getTrainings(): Promise<Training[]> {
    const raw = localStorage.getItem(TRAININGS_KEY);
    return raw ? JSON.parse(raw) : [];
  }

  async saveTraining(input: NewTrainingInput): Promise<Training> {
    const trainings = await this.getTrainings();
    const newTraining: Training = {
      ...input,
      id: crypto.randomUUID(),
      currentCompletions: 0,
      createdAt: new Date().toISOString(),
    };
    const updated = [...trainings, newTraining];
    localStorage.setItem(TRAININGS_KEY, JSON.stringify(updated));
    return newTraining;
  }

  async logCompletion(trainingId: string): Promise<Training> {
    const trainings = await this.getTrainings();
    let updatedItem: Training | null = null;

    const updated = trainings.map((item) => {
      if (item.id === trainingId) {
        updatedItem = {
          ...item,
          currentCompletions: item.currentCompletions + 1,
        };
        return updatedItem;
      }
      return item;
    });

    if (!updatedItem) throw new Error('Training not found');

    localStorage.setItem(TRAININGS_KEY, JSON.stringify(updated));
    return updatedItem;
  }

  async getRituals(): Promise<Ritual[]> {
    const raw = localStorage.getItem(RITUALS_KEY);
    return raw ? JSON.parse(raw) : [];
  }

  async saveRitual(name: string): Promise<Ritual> {
    const rituals = await this.getRituals();
    const newRitual: Ritual = {
      id: crypto.randomUUID(),
      name,
    };
    const updated = [...rituals, newRitual];
    localStorage.setItem(RITUALS_KEY, JSON.stringify(updated));
    return newRitual;
  }
}