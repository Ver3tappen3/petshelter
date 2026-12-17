import type {
  AdoptionApplication,
  Animal,
  VisitorProfile
} from '../types';

import { initialAnimals } from '../data/animals';
import { markExpiredApplications } from './adoption';

const keys = {
  animals: 'petshelter.animals',
  applications: 'petshelter.applications',
  profile: 'petshelter.profile'
};

function read<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);

    return value
      ? JSON.parse(value) as T
      : fallback;
  } catch {
    return fallback;
  }
}

export const loadAnimals = (): Animal[] =>
  read<Animal[]>(keys.animals, initialAnimals);

export const loadApplications = (): AdoptionApplication[] => {
  const saved = read<
    (AdoptionApplication & {
      hadExperience?: boolean;
      hasOtherAnimals?: boolean;
    })[]
  >(keys.applications, []);

  const migrated = saved.map(app => ({
    ...app,
    hasOtherAnimals:
      typeof app.hasOtherAnimals === 'boolean'
        ? app.hasOtherAnimals
        : false
  }));

  return markExpiredApplications(migrated);
};

export const loadProfile = (): VisitorProfile =>
  read<VisitorProfile>(keys.profile, {
    fullName: '',
    phone: ''
  });

export function saveState(
  animals: Animal[],
  applications: AdoptionApplication[],
  profile: VisitorProfile
) {
  localStorage.setItem(
    keys.animals,
    JSON.stringify(animals)
  );

  localStorage.setItem(
    keys.applications,
    JSON.stringify(applications)
  );

  localStorage.setItem(
    keys.profile,
    JSON.stringify(profile)
  );
}