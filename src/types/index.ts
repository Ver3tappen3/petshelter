export type AnimalKind = 'Кошка' | 'Собака' | 'Другое';
export type AnimalStatus = 'Доступно' | 'Зарезервировано' | 'Пристроено';
export type ApplicationStatus = 'На рассмотрении' | 'Одобрена' | 'Отклонена';

export interface Animal {
  id: string;
  name: string;
  kind: AnimalKind;
  age: number;
  sex: 'Мальчик' | 'Девочка';
  image: string;
  description: string;
  status: AnimalStatus;
}

export interface AdoptionApplication {
  id: string;
  animalId: string;
  animalName: string;
  fullName: string;
  phone: string;
  reason: string;
  hadExperience: boolean;
  status: ApplicationStatus;
  createdAt: string;
}

export interface VisitorProfile {
  fullName: string;
  phone: string;
}
