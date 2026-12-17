
import { describe, expect, it } from 'vitest';

import {
  approveApplication,
  ageGroup,
  cancelApproval,
  createApplication,
  markAdopted,
  validateApplication,
  markExpiredApplications
} from './adoption';

import type {
  Animal,
  AdoptionApplication
} from '../types';

const animal: Animal = {
  id: 'a1',
  name: 'Луна',
  kind: 'Кошка',
  age: 2,
  sex: 'Девочка',
  image: '',
  description: '',
  status: 'Доступно'
};

const makeApp = (
  id: string,
  status: AdoptionApplication['status'] = 'На рассмотрении'
): AdoptionApplication => ({
  id,
  animalId: 'a1',
  animalName: 'Луна',
  fullName: 'Анна Иванова',
  phone: '+77000000000',
  reason: 'Я готова заботиться о питомце и дать ему дом.',
  hasOtherAnimals: false,
  status,
  createdAt: '2026-01-01T10:00:00.000Z'
});

const validInput = {
  animal,
  fullName: 'Анна Иванова',
  phone: '+77000000000',
  reason: 'Я готова заботиться о питомце и дать ему дом.',
  hasOtherAnimals: false
};

describe('Сценарий 1. Успешная подача заявки', () => {
  it('создаёт заявку со статусом на рассмотрении', () => {
    const app = createApplication({
      ...validInput,
      phone: '+77000000000'
    });

    expect(app.status).toBe('На рассмотрении');
    expect(app.animalId).toBe('a1');
    expect(app.hasOtherAnimals).toBe(false);
  });
});

describe('Сценарий 2. Причина короче 30 символов', () => {
  it('отклоняет причину из 29 символов', () => {
    expect(
      validateApplication({
        ...validInput,
        reason: 'а'.repeat(29),
        phone: '+77000000000'
      })
    ).toContain('30');
  });

  it('принимает причину из 30 символов', () => {
    expect(
      validateApplication({
        ...validInput,
        reason: 'а'.repeat(30),
        phone: '+77000000000'
      })
    ).toBeNull();
  });
});

describe('Сценарий 3. Одобрение заявки', () => {
  it('одобряет одну заявку и отклоняет остальные', () => {
    const result = approveApplication(
      [makeApp('1'), makeApp('2')],
      [animal],
      '1'
    );

    expect(
      result.applications.find(a => a.id === '1')?.status
    ).toBe('Одобрена');

    expect(
      result.applications.find(a => a.id === '2')?.status
    ).toBe('Отклонена');

    expect(result.animals[0].status).toBe('Зарезервировано');
  });
});

describe('Сценарий 4. Отмена одобрения', () => {
  it('возвращает заявку на рассмотрение и животное в доступные', () => {
    const approved = approveApplication(
      [makeApp('1')],
      [animal],
      '1'
    );

    const result = cancelApproval(
      approved.applications,
      approved.animals,
      '1'
    );

    expect(result.applications[0].status).toBe('На рассмотрении');
    expect(result.animals[0].status).toBe('Доступно');
  });
});

describe('Сценарий 5. Пристройство животного', () => {
  it('меняет зарезервированное животное на пристроенное', () => {
    const reserved = {
      ...animal,
      status: 'Зарезервировано' as const
    };

    expect(
      markAdopted([reserved], 'a1')[0].status
    ).toBe('Пристроено');
  });
});

describe('Граничные условия', () => {
  it('не разрешает заявку на зарезервированное животное', () => {
    expect(
      validateApplication({
        ...validInput,
        animal: {
          ...animal,
          status: 'Зарезервировано'
        },
        phone: '+77000000000'
      })
    ).toContain('недоступно');
  });

  it('распределяет возрастные границы по спецификации', () => {
    expect(ageGroup(0.9)).toBe('baby');
    expect(ageGroup(1)).toBe('adult');
    expect(ageGroup(5)).toBe('adult');
    expect(ageGroup(5.1)).toBe('senior');
  });

  it('не позволяет одобрить заявку повторно', () => {
    const first = approveApplication(
      [makeApp('1')],
      [animal],
      '1'
    );

    expect(() =>
      approveApplication(
        first.applications,
        first.animals,
        '1'
      )
    ).toThrow();
  });
});

describe('Сценарий 6. Ограничение активных заявок', () => {
  it('разрешает подать вторую активную заявку', () => {
    const applications = [makeApp('1')];

    expect(
      validateApplication(validInput, applications)
    ).toBeNull();
  });

  it('запрещает подать третью активную заявку', () => {
    const applications = [
      makeApp('1'),
      makeApp('2')
    ];

    expect(
      validateApplication(validInput, applications)
    ).toContain('2 активные заявки');
  });

  it('не считает отклонённые заявки активными', () => {
    const applications = [
      makeApp('1', 'Отклонена'),
      makeApp('2', 'Отклонена')
    ];

    expect(
      validateApplication(validInput, applications)
    ).toBeNull();
  });

  it('не считает просроченные заявки активными', () => {
    const applications = [
      makeApp('1', 'Просрочена'),
      makeApp('2', 'Просрочена')
    ];

    expect(
      validateApplication(validInput, applications)
    ).toBeNull();
  });
});

describe('Сценарий 7. Просрочка заявок', () => {
  it('помечает заявку просроченной через 3 дня', () => {
    const application: AdoptionApplication = {
      ...makeApp('1'),
      createdAt: '2026-12-10T10:00:00.000Z'
    };

    const result = markExpiredApplications(
      [application],
      new Date('2026-12-13T10:00:00.000Z')
    );

    expect(result[0].status).toBe('Просрочена');
  });

  it('не просрочивает заявку, которой меньше 3 дней', () => {
    const application: AdoptionApplication = {
      ...makeApp('1'),
      createdAt: '2026-12-11T10:00:00.000Z'
    };

    const result = markExpiredApplications(
      [application],
      new Date('2026-12-13T10:00:00.000Z')
    );

    expect(result[0].status).toBe('На рассмотрении');
  });

  it('не меняет статус одобренной заявки', () => {
    const application = makeApp('1', 'Одобрена');

    const result = markExpiredApplications(
      [application],
      new Date('2026-12-20T10:00:00.000Z')
    );

    expect(result[0].status).toBe('Одобрена');
  });
});
