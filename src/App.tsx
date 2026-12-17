import { useEffect, useMemo, useState } from 'react';
import {
  Heart,
  PawPrint,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
  BarChart3
} from 'lucide-react';

import type {
  AdoptionApplication,
  Animal,
  AnimalKind,
  VisitorProfile
} from './types';

import {
  ageGroup,
  approveApplication,
  cancelApproval,
  createApplication,
  markAdopted,
  rejectApplication,
  validateApplication,
  markExpiredApplications
} from './utils/adoption';

import {
  loadAnimals,
  loadApplications,
  loadProfile,
  saveState
} from './utils/storage';

type Page =
  | 'catalog'
  | 'mine'
  | 'admin'
  | 'favorites'
  | 'statistics';

type AgeFilter = 'all' | 'baby' | 'adult' | 'senior';

const FAVORITES_KEY = 'petshelter-favorites';

export default function App() {
  const [animals, setAnimals] = useState<Animal[]>(loadAnimals);
  const [applications, setApplications] =
    useState<AdoptionApplication[]>(loadApplications);
  const [profile, setProfile] =
    useState<VisitorProfile>(loadProfile);

  const [page, setPage] = useState<Page>('catalog');
  const [staffMode, setStaffMode] = useState(false);

  const [kind, setKind] = useState<'Все' | AnimalKind>('Все');
  const [age, setAge] = useState<AgeFilter>('all');
  const [search, setSearch] = useState('');

  const [selected, setSelected] = useState<Animal | null>(null);
  const [toast, setToast] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);

  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_KEY);
      return saved ? JSON.parse(saved) as string[] : [];
    } catch {
      return [];
    }
  });

  // Сохранение данных
  useEffect(() => {
    saveState(animals, applications, profile);
  }, [animals, applications, profile]);

  // Сохранение избранного
  useEffect(() => {
    localStorage.setItem(
      FAVORITES_KEY,
      JSON.stringify(favorites)
    );
  }, [favorites]);

  // Автоматическая проверка просроченных заявок
  useEffect(() => {
    const checkExpired = () => {
      setApplications(current =>
        markExpiredApplications(current)
      );
    };

    checkExpired();

    const timer = window.setInterval(checkExpired, 60_000);

    return () => window.clearInterval(timer);
  }, []);

  // Уведомления
  useEffect(() => {
    if (!toast) return;

    const timer = window.setTimeout(
      () => setToast(''),
      3200
    );

    return () => window.clearTimeout(timer);
  }, [toast]);

  const toggleFavorite = (id: string) => {
    const alreadyFavorite = favorites.includes(id);

    setFavorites(current =>
      current.includes(id)
        ? current.filter(item => item !== id)
        : [...current, id]
    );

    setToast(
      alreadyFavorite
        ? 'Удалено из избранного.'
        : 'Добавлено в избранное!'
    );
  };

  // Фильтрация животных
  const visibleAnimals = useMemo(() => {
    return animals.filter(animal => {
      const kindOk =
        kind === 'Все' || animal.kind === kind;

      const ageOk =
        age === 'all' || ageGroup(animal.age) === age;

      const searchOk =
        animal.name.toLowerCase().includes(search.toLowerCase());

      return kindOk && ageOk && searchOk;
    });
  }, [animals, kind, age, search]);

  const favoriteAnimals = visibleAnimals.filter(animal =>
    favorites.includes(animal.id)
  );

  // Отправка заявки
  const submitApplication = (
    animal: Animal,
    form: HTMLFormElement
  ) => {
    const data = new FormData(form);

    const input = {
      animal,
      fullName: String(data.get('fullName') || ''),
      phone: String(data.get('phone') || ''),
      reason: String(data.get('reason') || ''),
      hasOtherAnimals: data.get('hasOtherAnimals') === 'yes'
    };

    const error = validateApplication(
      input,
      applications
    );

    if (error) {
      setToast(error);
      return;
    }

    const application = createApplication(input);

    setApplications(current => [
      ...current,
      application
    ]);

    setProfile({
      fullName: input.fullName,
      phone: input.phone
    });

    setSelected(null);
    setToast('Заявка успешно отправлена!');
  };

  // Обработка действий сотрудника
  const runStaffAction = (
    action: () => void,
    success: string
  ) => {
    try {
      action();
      setToast(success);
    } catch (error) {
      setToast(
        error instanceof Error
          ? error.message
          : 'Не удалось выполнить действие.'
      );
    }
  };

  const handleApprove = (id: string) => {
    runStaffAction(() => {
      const result = approveApplication(
        applications,
        animals,
        id
      );

      setApplications(result.applications);
      setAnimals(result.animals);
    }, 'Заявка одобрена. Остальные заявки на это животное отклонены.');
  };

  const handleCancel = (id: string) => {
    runStaffAction(() => {
      const result = cancelApproval(
        applications,
        animals,
        id
      );

      setApplications(result.applications);
      setAnimals(result.animals);
    }, 'Одобрение отменено.');
  };

  const handleAdopted = (id: string) => {
    runStaffAction(() => {
      setAnimals(current =>
        markAdopted(current, id)
      );
    }, 'Животное отмечено как пристроенное.');
  };

  const handleReject = (id: string) => {
    setApplications(current =>
      rejectApplication(current, id)
    );

    setToast('Заявка отклонена.');
  };

  // Заявки текущего пользователя
  const mine = applications.filter(
    app => app.phone === profile.phone && profile.phone
  );

  const activeApplications = applications.filter(
    app =>
      app.phone === profile.phone &&
      profile.phone &&
      (
        app.status === 'На рассмотрении' ||
        app.status === 'Одобрена'
      )
  );

  // Статистика
  const shelterStats = {
    totalAnimals: animals.length,

    availableAnimals: animals.filter(
      animal => animal.status === 'Доступно'
    ).length,

    adoptedAnimals: animals.filter(
      animal => animal.status === 'Пристроено'
    ).length,

    reservedAnimals: animals.filter(
      animal => animal.status === 'Зарезервировано'
    ).length,

    totalApplications: applications.length,

    pendingApplications: applications.filter(
      app => app.status === 'На рассмотрении'
    ).length,

    approvedApplications: applications.filter(
      app => app.status === 'Одобрена'
    ).length,

    rejectedApplications: applications.filter(
      app => app.status === 'Отклонена'
    ).length,

    expiredApplications: applications.filter(
      app => app.status === 'Просрочена'
    ).length
  };

  const openPage = (nextPage: Page) => {
    setPage(nextPage);
    setSelected(null);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <button
          className="brand"
          onClick={() => openPage('catalog')}
        >
          <span className="brand-mark">
            <PawPrint size={22} />
          </span>

          <span>
            pet<span className="brand-accent">shelter</span>
          </span>
        </button>

        <nav className="nav-links">
          <button
            className={page === 'catalog' ? 'nav-link active' : 'nav-link'}
            onClick={() => openPage('catalog')}
          >
            Каталог
          </button>

          <button
            className={page === 'favorites' ? 'nav-link active' : 'nav-link'}
            onClick={() => openPage('favorites')}
          >
            <Heart size={14} className="nav-heart" />
            Избранное
            <span className="nav-count">{favorites.length}</span>
          </button>

          <button
            className={page === 'mine' ? 'nav-link active' : 'nav-link'}
            onClick={() => openPage('mine')}
          >
            Мои заявки
            <span className="nav-count">{mine.length}</span>
          </button>

          {staffMode && (
            <>
              <button
                className={page === 'admin' ? 'nav-link active' : 'nav-link'}
                onClick={() => openPage('admin')}
              >
                Заявки приюта
              </button>

              <button
                className={page === 'statistics' ? 'nav-link active' : 'nav-link'}
                onClick={() => openPage('statistics')}
              >
                <BarChart3 size={15} />
                Статистика
              </button>
            </>
          )}
        </nav>

        <div className="header-actions">
          <button
            className="profile-button"
            onClick={() => setProfileOpen(true)}
          >
            Мои данные
          </button>

          <label className="staff-toggle">
            <input
              type="checkbox"
              checked={staffMode}
              onChange={event => {
                setStaffMode(event.target.checked);
                setPage(event.target.checked ? 'admin' : 'catalog');
                setSelected(null);
              }}
            />

            <ShieldCheck size={17} />
            <span>Режим сотрудника</span>
          </label>
        </div>
      </header>

      <main>
        {page === 'catalog' && !selected && (
          <>
            <section className="hero">
              <div className="hero-copy">
                <span className="eyebrow">
                  <Heart size={14} fill="currentColor" />
                  ДОМ НАЧИНАЕТСЯ С ДРУЖБЫ
                </span>

                <h1>
                  У каждого хвостика
                  <br />
                  <em>есть своя история.</em>
                </h1>

                <p>
                  А впереди может быть ваша общая.
                  Познакомьтесь с теми, кто ждёт заботливого человека.
                </p>

                <button
                  className="primary-btn"
                  onClick={() =>
                    document.getElementById('catalog')?.scrollIntoView({
                      behavior: 'smooth'
                    })
                  }
                >
                  Найти друга <span>↗</span>
                </button>
              </div>

              <div className="hero-art">
                <div className="hero-blob"></div>

                <img
                  src="https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=900"
                  alt="Собака из приюта"
                />

                <div className="hero-note">
                  <span>♥</span>

                  <div>
                    <b>{shelterStats.availableAnimals} хвостиков</b>
                    <small>ищут свой дом</small>
                  </div>
                </div>
              </div>

              <div className="hero-bottom">
                МАЛЕНЬКИЙ ШАГ ДЛЯ ВАС — ЦЕЛЫЙ МИР ДЛЯ НИХ
                <span>✳</span>
              </div>
            </section>

            <section className="catalog-section" id="catalog">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">НАШИ ПОДОПЕЧНЫЕ</span>
                  <h2>Знакомьтесь, это они</h2>
                </div>

                <span className="results-count">
                  {visibleAnimals.length} животных
                </span>
              </div>

              <div className="filters">
                <div className="search-box">
                  <Search size={17} />

                  <input
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                    placeholder="Найти по кличке..."
                  />
                </div>

                <div className="filter-control">
                  <SlidersHorizontal size={16} />

                  <select
                    value={kind}
                    onChange={event =>
                      setKind(event.target.value as 'Все' | AnimalKind)
                    }
                  >
                    <option value="Все">Все животные</option>
                    <option value="Кошка">Кошки</option>
                    <option value="Собака">Собаки</option>
                    <option value="Другое">Другие</option>
                  </select>
                </div>

                <select
                  className="age-select"
                  value={age}
                  onChange={event =>
                    setAge(event.target.value as AgeFilter)
                  }
                >
                  <option value="all">Любой возраст</option>
                  <option value="baby">До 1 года</option>
                  <option value="adult">1–5 лет</option>
                  <option value="senior">Старше 5 лет</option>
                </select>
              </div>

              <AnimalGrid
                animals={visibleAnimals}
                favorites={favorites}
                onSelect={setSelected}
                onToggleFavorite={toggleFavorite}
              />
            </section>
          </>
        )}

        {page === 'favorites' && (
          <section className="content-page">
            <span className="eyebrow">
              <Heart size={14} />
              ВАШИ ЛЮБИМЦЫ
            </span>

            <h2>Избранное</h2>

            {favoriteAnimals.length > 0 ? (
              <AnimalGrid
                animals={favoriteAnimals}
                favorites={favorites}
                onSelect={animal => {
                  setPage('catalog');
                  setSelected(animal);
                }}
                onToggleFavorite={toggleFavorite}
              />
            ) : (
              <div className="empty-state">
                Здесь пока пусто. Добавьте понравившихся животных
                в избранное, нажав на сердечко в каталоге.
              </div>
            )}
          </section>
        )}

        {page === 'catalog' && selected && (
          <section className="detail-view">
            <button
              className="back-btn"
              onClick={() => setSelected(null)}
            >
              ← Назад к каталогу
            </button>

            <div className="detail-card">
              <img
                className="detail-image"
                src={selected.image}
                alt={selected.name}
              />

              <div className="detail-content">
                <span className="eyebrow">
                  ДАВАЙТЕ ЗНАКОМИТЬСЯ
                </span>

                <h2>{selected.name}</h2>

                <p className="detail-meta">
                  {selected.kind} · {selected.age} лет · {selected.sex}
                </p>

                <span
                  className={`status-pill ${
                    selected.status === 'Доступно'
                      ? 'available'
                      : 'unavailable'
                  }`}
                >
                  {selected.status}
                </span>

                <p className="detail-description">
                  {selected.description}
                </p>

                <button
                  className={
                    favorites.includes(selected.id)
                      ? 'favorite-detail active'
                      : 'favorite-detail'
                  }
                  onClick={() => toggleFavorite(selected.id)}
                >
                  <Heart
                    size={17}
                    fill={
                      favorites.includes(selected.id)
                        ? 'currentColor'
                        : 'none'
                    }
                  />

                  {favorites.includes(selected.id)
                    ? 'В избранном'
                    : 'Добавить в избранное'}
                </button>

                {selected.status === 'Доступно' ? (
                  <form
                    className="application-form"
                    onSubmit={event => {
                      event.preventDefault();
                      submitApplication(selected, event.currentTarget);
                    }}
                  >
                    <h3>Заявка на знакомство</h3>

                    <label>
                      Ваше ФИО
                      <input
                        name="fullName"
                        defaultValue={profile.fullName}
                        placeholder="Например, Анна Иванова"
                        required
                      />
                    </label>

                    <label>
                      Номер телефона
                      <input
                        name="phone"
                        defaultValue={profile.phone}
                        placeholder="+7 700 000 00 00"
                        required
                      />
                    </label>

                    <label>
                      Почему хотите взять питомца?
                      <textarea
                        name="reason"
                        minLength={30}
                        placeholder="Расскажите немного о себе и будущем доме (минимум 30 символов)"
                        required
                      />
                    </label>

                    <fieldset>
                      <legend>
                        Есть ли у вас другие животные?
                      </legend>

                      <label className="radio-label">
                        <input
                          type="radio"
                          name="hasOtherAnimals"
                          value="yes"
                          required
                        />
                        Да
                      </label>

                      <label className="radio-label">
                        <input
                          type="radio"
                          name="hasOtherAnimals"
                          value="no"
                          required
                        />
                        Нет
                      </label>
                    </fieldset>

                    <button
                      className="primary-btn full-btn"
                      type="submit"
                    >
                      Отправить заявку <span>↗</span>
                    </button>

                    <p className="muted">
                      Можно иметь не более двух активных заявок одновременно.
                    </p>
                  </form>
                ) : (
                  <p className="notice">
                    Сейчас {selected.name} уже не ищет новые заявки.
                    Спасибо за понимание!
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {page === 'mine' && (
          <section className="content-page">
            <span className="eyebrow">
              ВАШИ ШАГИ К ДРУЖБЕ
            </span>

            <h2>Мои заявки</h2>

            {profile.phone && (
              <p className="muted">
                Активных заявок: {activeApplications.length} из 2.
              </p>
            )}

            {!profile.phone && (
              <div className="empty-state">
                Сначала отправьте заявку из каталога,
                чтобы увидеть её здесь.
              </div>
            )}

            {mine.length === 0 && profile.phone && (
              <div className="empty-state">
                Пока заявок нет. Загляните в каталог
                и познакомьтесь с питомцами.
              </div>
            )}

            <div className="application-list">
              {mine.map(app => (
                <ApplicationRow key={app.id} app={app} />
              ))}
            </div>
          </section>
        )}

        {page === 'admin' && staffMode && (
          <section className="content-page">
            <span className="eyebrow">
              ПАНЕЛЬ ПРИЮТА
            </span>

            <h2>Управление заявками</h2>

            <div className="admin-stats">
              <div>
                <b>{shelterStats.totalApplications}</b>
                <span>Всего заявок</span>
              </div>

              <div>
                <b>{shelterStats.pendingApplications}</b>
                <span>Ожидают решения</span>
              </div>

              <div>
                <b>{shelterStats.expiredApplications}</b>
                <span>Просрочены</span>
              </div>

              <div>
                <b>{shelterStats.availableAnimals}</b>
                <span>Ищут дом</span>
              </div>
            </div>

            {applications.length === 0 && (
              <div className="empty-state">
                Заявок пока нет. Они появятся после заполнения формы посетителем.
              </div>
            )}

            <div className="admin-list">
              {applications.map(app => {
                const animal = animals.find(
                  item => item.id === app.animalId
                );

                return (
                  <article className="admin-card" key={app.id}>
                    <div className="admin-card-top">
                      <div>
                        <span className="eyebrow">
                          {app.animalName}
                        </span>

                        <h3>{app.fullName}</h3>
                        <p>{app.phone}</p>
                      </div>

                      <Status status={app.status} />
                    </div>

                    <p className="admin-reason">
                      «{app.reason}»
                    </p>

                    <p className="muted">
                      Другие животные: {app.hasOtherAnimals ? 'Да' : 'Нет'}
                    </p>

                    <p className="muted">
                      Дата подачи: {' '}
                      {new Date(app.createdAt).toLocaleDateString('ru-RU')}
                    </p>

                    <div className="admin-actions">
                      {app.status === 'На рассмотрении' && (
                        <>
                          <button
                            className="primary-btn small"
                            onClick={() => handleApprove(app.id)}
                          >
                            Одобрить
                          </button>

                          <button
                            className="secondary-btn"
                            onClick={() => handleReject(app.id)}
                          >
                            Отклонить
                          </button>
                        </>
                      )}

                      {app.status === 'Одобрена' && (
                        <>
                          <button
                            className="secondary-btn"
                            onClick={() => handleCancel(app.id)}
                          >
                            Отменить одобрение
                          </button>

                          {animal?.status === 'Зарезервировано' && (
                            <button
                              className="primary-btn small"
                              onClick={() => handleAdopted(animal.id)}
                            >
                              Забрали
                            </button>
                          )}
                        </>
                      )}

                      {app.status === 'Просрочена' && (
                        <span className="muted">
                          Срок рассмотрения истёк.
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {page === 'statistics' && staffMode && (
          <section className="content-page statistics-page">
            <span className="eyebrow">
              <BarChart3 size={15} />
              АНАЛИТИКА ПРИЮТА
            </span>

            <h2>Статистика приюта</h2>

            <p className="stats-description">
              Общая информация о животных и заявках на усыновление.
              Показатели обновляются автоматически.
            </p>

            <h3 className="stats-subtitle">Животные</h3>

            <div className="stats-grid">
              <StatCard
                title="Всего животных"
                value={shelterStats.totalAnimals}
                description="В базе приюта"
              />

              <StatCard
                title="Ищут дом"
                value={shelterStats.availableAnimals}
                description="Доступны для знакомства"
              />

              <StatCard
                title="Нашли семью"
                value={shelterStats.adoptedAnimals}
                description="Уже пристроены"
              />

              <StatCard
                title="Зарезервированы"
                value={shelterStats.reservedAnimals}
                description="Ожидают переезда"
              />
            </div>

            <h3 className="stats-subtitle">Заявки</h3>

            <div className="stats-grid">
              <StatCard
                title="Всего заявок"
                value={shelterStats.totalApplications}
                description="Все обращения"
              />

              <StatCard
                title="На рассмотрении"
                value={shelterStats.pendingApplications}
                description="Ожидают решения"
              />

              <StatCard
                title="Одобрено"
                value={shelterStats.approvedApplications}
                description="Положительные решения"
              />

              <StatCard
                title="Отклонено"
                value={shelterStats.rejectedApplications}
                description="Отклонённые обращения"
              />

              <StatCard
                title="Просрочено"
                value={shelterStats.expiredApplications}
                description="Не рассмотрены за 3 дня"
              />
            </div>

            <div className="stats-summary">
              <h3>Краткий отчёт</h3>

              <p>
                Сейчас в приюте {shelterStats.availableAnimals} животных
                ищут новый дом.
              </p>

              <p>
                Всего поступило {shelterStats.totalApplications} заявок,
                из них одобрено {shelterStats.approvedApplications}.
              </p>

              <p>
                Просроченных заявок: {shelterStats.expiredApplications}.
              </p>

              <p>
                {shelterStats.adoptedAnimals} животных уже нашли семью.
              </p>
            </div>
          </section>
        )}
      </main>

      <footer>
        <div className="footer-brand">
          <PawPrint size={20} />
          petshelter
        </div>

        <p>Каждому хвостику — свой дом. © 2026</p>

        <span>Сделано с заботой ♡</span>
      </footer>

      {toast && (
        <div className="toast" role="status">
          {toast}

          <button
            onClick={() => setToast('')}
            aria-label="Закрыть"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {profileOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setProfileOpen(false)}
        >
          <div
            className="modal"
            onClick={event => event.stopPropagation()}
          >
            <button
              className="modal-close"
              onClick={() => setProfileOpen(false)}
            >
              <X />
            </button>

            <h3>Ваш профиль</h3>

            <p>Данные сохраняются для следующих заявок.</p>

            <label>
              ФИО
              <input
                value={profile.fullName}
                onChange={event =>
                  setProfile({
                    ...profile,
                    fullName: event.target.value
                  })
                }
              />
            </label>

            <label>
              Телефон
              <input
                value={profile.phone}
                onChange={event =>
                  setProfile({
                    ...profile,
                    phone: event.target.value
                  })
                }
              />
            </label>

            <button
              className="primary-btn full-btn"
              onClick={() => {
                setProfileOpen(false);
                setToast('Профиль сохранён.');
              }}
            >
              Сохранить
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AnimalGrid({
  animals,
  favorites,
  onSelect,
  onToggleFavorite
}: {
  animals: Animal[];
  favorites: string[];
  onSelect: (animal: Animal) => void;
  onToggleFavorite: (id: string) => void;
}) {
  if (animals.length === 0) {
    return (
      <div className="empty-state">
        Животных не нашли. Попробуйте изменить фильтры.
      </div>
    );
  }

  return (
    <div className="animal-grid">
      {animals.map(animal => {
        const isFavorite = favorites.includes(animal.id);

        return (
          <article className="animal-card" key={animal.id}>
            <button
              className="animal-photo"
              onClick={() => onSelect(animal)}
            >
              <img
                src={animal.image}
                alt={animal.name}
                loading="lazy"
              />

              <span
                className={`status-pill ${
                  animal.status === 'Доступно'
                    ? 'available'
                    : 'unavailable'
                }`}
              >
                {animal.status}
              </span>

              <span className="photo-arrow">↗</span>
            </button>

            <button
              className={
                isFavorite
                  ? 'favorite-btn active'
                  : 'favorite-btn'
              }
              onClick={() => onToggleFavorite(animal.id)}
              aria-label={
                isFavorite
                  ? 'Убрать из избранного'
                  : 'Добавить в избранное'
              }
              title={
                isFavorite
                  ? 'Убрать из избранного'
                  : 'Добавить в избранное'
              }
            >
              <Heart
                size={18}
                fill={isFavorite ? 'currentColor' : 'none'}
              />
            </button>

            <div className="animal-info">
              <div className="animal-title">
                <h3>{animal.name}</h3>

                <span>
                  {animal.sex === 'Девочка' ? '♀' : '♂'}
                </span>
              </div>

              <p>
                {animal.kind} · {
                  animal.age < 1
                    ? `${Math.round(animal.age * 12)} мес.`
                    : `${animal.age} лет`
                }
              </p>

              <button
                className="text-btn"
                onClick={() => onSelect(animal)}
              >
                Познакомиться <span>→</span>
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function StatCard({
  title,
  value,
  description
}: {
  title: string;
  value: number;
  description: string;
}) {
  return (
    <div className="stat-card">
      <span>{title}</span>
      <strong>{value}</strong>
      <small>{description}</small>
    </div>
  );
}

function Status({
  status
}: {
  status: AdoptionApplication['status'];
}) {
  const cls =
    status === 'Одобрена'
      ? 'approved'
      : status === 'Отклонена'
        ? 'rejected'
        : status === 'Просрочена'
          ? 'expired'
          : 'pending';

  return (
    <span className={`status-pill ${cls}`}>
      {status}
    </span>
  );
}

function ApplicationRow({
  app
}: {
  app: AdoptionApplication;
}) {
  return (
    <article className="my-application">
      <div>
        <span className="eyebrow">ПИТОМЕЦ</span>
        <h3>{app.animalName}</h3>
        <p>
          {new Date(app.createdAt).toLocaleDateString('ru-RU')}
        </p>
      </div>

      <Status status={app.status} />
    </article>
  );
}