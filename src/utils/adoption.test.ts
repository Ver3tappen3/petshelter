import { describe, expect, it } from 'vitest';
import { approveApplication, ageGroup, cancelApproval, createApplication, markAdopted, validateApplication } from './adoption';
import type { Animal, AdoptionApplication } from '../types';

const animal: Animal = { id: 'a1', name: 'Луна', kind: 'Кошка', age: 2, sex: 'Девочка', image: '', description: '', status: 'Доступно' };
const makeApp = (id: string): AdoptionApplication => ({
  id, animalId: 'a1', animalName: 'Луна', fullName: 'Анна Иванова', phone: '+77000000000',
  reason: 'Я готова заботиться о питомце и дать ему дом.', hadExperience: false,
  status: 'На рассмотрении', createdAt: '2026-01-01'
});

describe('Сценарий 1. Успешная подача заявки', () => {
  it('создаёт заявку со статусом на рассмотрении', () => {
    const app = createApplication({ animal, fullName: 'Анна Иванова', phone: '123', reason: 'Я готова заботиться о питомце и дать ему дом.', hadExperience: false });
    expect(app.status).toBe('На рассмотрении');
    expect(app.animalId).toBe('a1');
  });
});

describe('Сценарий 2. Причина короче 30 символов', () => {
  it('отклоняет причину из 29 символов', () => {
    expect(validateApplication({ animal, fullName: 'Анна', phone: '123', reason: 'а'.repeat(29), hadExperience: false })).toContain('30');
  });
  it('принимает причину из 30 символов', () => {
    expect(validateApplication({ animal, fullName: 'Анна', phone: '123', reason: 'а'.repeat(30), hadExperience: false })).toBeNull();
  });
});

describe('Сценарий 3. Одобрение заявки', () => {
  it('одобряет одну заявку и отклоняет остальные', () => {
    const result = approveApplication([makeApp('1'), makeApp('2')], [animal], '1');
    expect(result.applications.find(a => a.id === '1')?.status).toBe('Одобрена');
    expect(result.applications.find(a => a.id === '2')?.status).toBe('Отклонена');
    expect(result.animals[0].status).toBe('Зарезервировано');
  });
});

describe('Сценарий 4. Отмена одобрения', () => {
  it('возвращает заявку на рассмотрение и животное в доступные', () => {
    const approved = approveApplication([makeApp('1')], [animal], '1');
    const result = cancelApproval(approved.applications, approved.animals, '1');
    expect(result.applications[0].status).toBe('На рассмотрении');
    expect(result.animals[0].status).toBe('Доступно');
  });
});

describe('Сценарий 5. Пристройство животного', () => {
  it('меняет зарезервированное животное на пристроенное', () => {
    const reserved = { ...animal, status: 'Зарезервировано' as const };
    expect(markAdopted([reserved], 'a1')[0].status).toBe('Пристроено');
  });
});

describe('Граничные условия', () => {
  it('не разрешает заявку на зарезервированное животное', () => {
    expect(validateApplication({ animal: { ...animal, status: 'Зарезервировано' }, fullName: 'Анна', phone: '123', reason: 'а'.repeat(30), hadExperience: false })).toContain('недоступно');
  });
  it('распределяет возрастные границы по спецификации', () => {
    expect(ageGroup(0.9)).toBe('baby');
    expect(ageGroup(1)).toBe('adult');
    expect(ageGroup(5)).toBe('adult');
    expect(ageGroup(5.1)).toBe('senior');
  });
  it('не позволяет одобрить заявку повторно', () => {
    const first = approveApplication([makeApp('1')], [animal], '1');
    expect(() => approveApplication(first.applications, first.animals, '1')).toThrow();
  });
});
