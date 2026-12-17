export type AnimalKind =
  | 'Кошка'
  | 'Собака'
  | 'Другое';

export type AnimalStatus =
  | 'Доступно'
  | 'Зарезервировано'
  | 'Пристроено';

export type ApplicationStatus =
  | 'На рассмотрении'
  | 'Одобрена'
  | 'Отклонена'
  | 'Просрочена';

export interface Animal {
  id: string;
  name: string;
  kind: AnimalKind;
  age: number;
  sex: string;
  status: AnimalStatus;
  description: string;
  image: string;
}

export interface AdoptionApplication {
  id: string;
  animalId: string;
  animalName: string;
  fullName: string;
  phone: string;
  reason: string;
  hasOtherAnimals: boolean;
  status: ApplicationStatus;
  createdAt: string;
}

export interface VisitorProfile {
  fullName: string;
  phone: string;
}