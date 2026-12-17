import type {
  AdoptionApplication,
  Animal,
  VisitorProfile
} from '../types';

export interface ApplicationInput {
  animal: Animal;
  fullName: string;
  phone: string;
  reason: string;
  hasOtherAnimals: boolean;
}

const MAX_ACTIVE_APPLICATIONS = 2;
const EXPIRATION_DAYS = 3;

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function validateApplication(
  input: ApplicationInput,
  applications: AdoptionApplication[] = []
): string | null {
  if (!input.fullName.trim()) {
    return 'Укажите ФИО.';
  }

  if (!input.phone.trim()) {
    return 'Укажите телефон.';
  }

  if (normalizePhone(input.phone).length < 10) {
    return 'Укажите корректный номер телефона.';
  }

  if (input.reason.trim().length < 30) {
    return 'Причина должна содержать не менее 30 символов.';
  }

  if (typeof input.hasOtherAnimals !== 'boolean') {
    return 'Укажите, есть ли у вас другие животные.';
  }

  if (input.animal.status !== 'Доступно') {
    return 'Это животное сейчас недоступно для заявок.';
  }

  const activeApplications = applications.filter(app => {
    const samePhone =
      normalizePhone(app.phone) === normalizePhone(input.phone);

    const isActive =
      app.status === 'На рассмотрении' ||
      app.status === 'Одобрена';

    return samePhone && isActive;
  });

  if (activeApplications.length >= MAX_ACTIVE_APPLICATIONS) {
    return 'У вас уже есть 2 активные заявки. Дождитесь решения по одной из них.';
  }

  return null;
}

export function createApplication(
  input: ApplicationInput
): AdoptionApplication {
  return {
    id: crypto.randomUUID(),
    animalId: input.animal.id,
    animalName: input.animal.name,
    fullName: input.fullName.trim(),
    phone: input.phone.trim(),
    reason: input.reason.trim(),
    hasOtherAnimals: input.hasOtherAnimals,
    status: 'На рассмотрении',
    createdAt: new Date().toISOString()
  };
}

/**
 * Автоматически помечает заявки как просроченные,
 * если они не были рассмотрены в течение трёх дней.
 */
export function markExpiredApplications(
  applications: AdoptionApplication[],
  now: Date = new Date()
): AdoptionApplication[] {
  const expirationTime =
    EXPIRATION_DAYS * 24 * 60 * 60 * 1000;

  return applications.map(app => {
    if (app.status !== 'На рассмотрении') {
      return app;
    }

    const createdAt = new Date(app.createdAt).getTime();

    if (!Number.isFinite(createdAt)) {
      return app;
    }

    if (now.getTime() - createdAt >= expirationTime) {
      return {
        ...app,
        status: 'Просрочена'
      };
    }

    return app;
  });
}

export function approveApplication(
  applications: AdoptionApplication[],
  animals: Animal[],
  applicationId: string
): {
  applications: AdoptionApplication[];
  animals: Animal[];
} {
  const target = applications.find(
    item => item.id === applicationId
  );

  if (!target || target.status !== 'На рассмотрении') {
    throw new Error('Заявка больше не ожидает решения.');
  }

  const animal = animals.find(
    item => item.id === target.animalId
  );

  if (!animal || animal.status !== 'Доступно') {
    throw new Error('Животное уже недоступно.');
  }

  return {
    applications: applications.map(item =>
      item.animalId === target.animalId &&
      item.status === 'На рассмотрении'
        ? {
            ...item,
            status:
              item.id === applicationId
                ? 'Одобрена'
                : 'Отклонена'
          }
        : item
    ),

    animals: animals.map(item =>
      item.id === target.animalId
        ? {
            ...item,
            status: 'Зарезервировано'
          }
        : item
    )
  };
}

export function rejectApplication(
  applications: AdoptionApplication[],
  applicationId: string
): AdoptionApplication[] {
  return applications.map(item =>
    item.id === applicationId &&
    item.status === 'На рассмотрении'
      ? {
          ...item,
          status: 'Отклонена'
        }
      : item
  );
}

export function cancelApproval(
  applications: AdoptionApplication[],
  animals: Animal[],
  applicationId: string
): {
  applications: AdoptionApplication[];
  animals: Animal[];
} {
  const target = applications.find(
    item => item.id === applicationId
  );

  if (!target || target.status !== 'Одобрена') {
    throw new Error('Одобренная заявка не найдена.');
  }

  const animal = animals.find(
    item => item.id === target.animalId
  );

  if (!animal || animal.status !== 'Зарезервировано') {
    throw new Error('Нельзя отменить это одобрение.');
  }

  return {
    applications: applications.map(item =>
      item.id === applicationId
        ? {
            ...item,
            status: 'На рассмотрении'
          }
        : item
    ),

    animals: animals.map(item =>
      item.id === target.animalId
        ? {
            ...item,
            status: 'Доступно'
          }
        : item
    )
  };
}

export function markAdopted(
  animals: Animal[],
  animalId: string
): Animal[] {
  const animal = animals.find(
    item => item.id === animalId
  );

  if (!animal || animal.status !== 'Зарезервировано') {
    throw new Error(
      'Пристроить можно только зарезервированное животное.'
    );
  }

  return animals.map(item =>
    item.id === animalId
      ? {
          ...item,
          status: 'Пристроено'
        }
      : item
  );
}

export function ageGroup(
  age: number
): 'baby' | 'adult' | 'senior' {
  if (age < 1) return 'baby';
  if (age <= 5) return 'adult';
  return 'senior';
}

export function profileFromApplication(
  app: AdoptionApplication
): VisitorProfile {
  return {
    fullName: app.fullName,
    phone: app.phone
  };
}