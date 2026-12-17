import type { AdoptionApplication, Animal, VisitorProfile } from '../types';

export interface ApplicationInput {
  animal: Animal;
  fullName: string;
  phone: string;
  reason: string;
  hadExperience: boolean;
}

export function validateApplication(input: ApplicationInput): string | null {
  if (!input.fullName.trim()) return 'Укажите ФИО.';
  if (!input.phone.trim()) return 'Укажите телефон.';
  if (input.reason.trim().length < 30) return 'Причина должна содержать не менее 30 символов.';
  if (!input.hadExperience && input.hadExperience !== false) return 'Укажите, был ли опыт содержания животных.';
  if (input.animal.status !== 'Доступно') return 'Это животное сейчас недоступно для заявок.';
  return null;
}

export function createApplication(input: ApplicationInput): AdoptionApplication {
  return {
    id: crypto.randomUUID(),
    animalId: input.animal.id,
    animalName: input.animal.name,
    fullName: input.fullName.trim(),
    phone: input.phone.trim(),
    reason: input.reason.trim(),
    hadExperience: input.hadExperience,
    status: 'На рассмотрении',
    createdAt: new Date().toISOString()
  };
}

export function approveApplication(
  applications: AdoptionApplication[],
  animals: Animal[],
  applicationId: string
): { applications: AdoptionApplication[]; animals: Animal[] } {
  const target = applications.find(item => item.id === applicationId);
  if (!target || target.status !== 'На рассмотрении') throw new Error('Заявка больше не ожидает решения.');
  const animal = animals.find(item => item.id === target.animalId);
  if (!animal || animal.status !== 'Доступно') throw new Error('Животное уже недоступно.');

  return {
    applications: applications.map(item => item.animalId === target.animalId
      ? { ...item, status: item.id === applicationId ? 'Одобрена' : 'Отклонена' }
      : item),
    animals: animals.map(item => item.id === target.animalId ? { ...item, status: 'Зарезервировано' } : item)
  };
}

export function rejectApplication(applications: AdoptionApplication[], applicationId: string) {
  return applications.map(item => item.id === applicationId && item.status === 'На рассмотрении'
    ? { ...item, status: 'Отклонена' as const }
    : item);
}

export function cancelApproval(
  applications: AdoptionApplication[],
  animals: Animal[],
  applicationId: string
) {
  const target = applications.find(item => item.id === applicationId);
  if (!target || target.status !== 'Одобрена') throw new Error('Одобренная заявка не найдена.');
  const animal = animals.find(item => item.id === target.animalId);
  if (!animal || animal.status !== 'Зарезервировано') throw new Error('Нельзя отменить это одобрение.');
  return {
    applications: applications.map(item => item.id === applicationId
      ? { ...item, status: 'На рассмотрении' as const }
      : item),
    animals: animals.map(item => item.id === target.animalId
      ? { ...item, status: 'Доступно' as const }
      : item)
  };
}

export function markAdopted(animals: Animal[], animalId: string): Animal[] {
  const animal = animals.find(item => item.id === animalId);
  if (!animal || animal.status !== 'Зарезервировано') throw new Error('Пристроить можно только зарезервированное животное.');
  return animals.map(item => item.id === animalId ? { ...item, status: 'Пристроено' } : item);
}

export function ageGroup(age: number): 'baby' | 'adult' | 'senior' {
  if (age < 1) return 'baby';
  if (age <= 5) return 'adult';
  return 'senior';
}

export function profileFromApplication(app: AdoptionApplication): VisitorProfile {
  return { fullName: app.fullName, phone: app.phone };
}
