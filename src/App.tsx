import { useEffect, useMemo, useState } from 'react';
import { Heart, PawPrint, Search, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import type { AdoptionApplication, Animal, AnimalKind, VisitorProfile } from './types';
import { ageGroup, approveApplication, cancelApproval, createApplication, markAdopted, rejectApplication, validateApplication } from './utils/adoption';
import { loadAnimals, loadApplications, loadProfile, saveState } from './utils/storage';

type Page = 'catalog' | 'mine' | 'admin';
type AgeFilter = 'all' | 'baby' | 'adult' | 'senior';

export default function App() {
  const [animals, setAnimals] = useState<Animal[]>(loadAnimals);
  const [applications, setApplications] = useState<AdoptionApplication[]>(loadApplications);
  const [profile, setProfile] = useState<VisitorProfile>(loadProfile);
  const [page, setPage] = useState<Page>('catalog');
  const [staffMode, setStaffMode] = useState(false);
  const [kind, setKind] = useState<'Все' | AnimalKind>('Все');
  const [age, setAge] = useState<AgeFilter>('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Animal | null>(null);
  const [toast, setToast] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => saveState(animals, applications, profile), [animals, applications, profile]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const visibleAnimals = useMemo(() => animals.filter(animal => {
    const kindOk = kind === 'Все' || animal.kind === kind;
    const ageOk = age === 'all' || ageGroup(animal.age) === age;
    const searchOk = animal.name.toLowerCase().includes(search.toLowerCase());
    return kindOk && ageOk && searchOk;
  }), [animals, kind, age, search]);

  const submitApplication = (animal: Animal, form: HTMLFormElement) => {
    const data = new FormData(form);
    const input = {
      animal,
      fullName: String(data.get('fullName') || ''),
      phone: String(data.get('phone') || ''),
      reason: String(data.get('reason') || ''),
      hadExperience: data.get('experience') === 'yes'
    };
    const error = validateApplication(input);
    if (error) { setToast(error); return; }
    const application = createApplication(input);
    setApplications(current => [...current, application]);
    setProfile({ fullName: input.fullName, phone: input.phone });
    setSelected(null);
    setToast('Заявка успешно отправлена!');
  };

  const runStaffAction = (action: () => void, success: string) => {
    try { action(); setToast(success); }
    catch (error) { setToast(error instanceof Error ? error.message : 'Не удалось выполнить действие.'); }
  };

  const handleApprove = (id: string) => runStaffAction(() => {
    const result = approveApplication(applications, animals, id);
    setApplications(result.applications);
    setAnimals(result.animals);
  }, 'Заявка одобрена. Остальные заявки на это животное отклонены.');

  const handleCancel = (id: string) => runStaffAction(() => {
    const result = cancelApproval(applications, animals, id);
    setApplications(result.applications);
    setAnimals(result.animals);
  }, 'Одобрение отменено.');

  const handleAdopted = (id: string) => runStaffAction(() => {
    setAnimals(current => markAdopted(current, id));
  }, 'Животное отмечено как пристроенное.');

  const mine = applications.filter(app => app.phone === profile.phone && profile.phone);

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => { setPage('catalog'); setSelected(null); }}>
          <span className="brand-mark"><PawPrint size={22} /></span>
          <span>pet<span className="brand-accent">shelter</span></span>
        </button>
        <nav className="nav-links">
          <button className={page === 'catalog' ? 'nav-link active' : 'nav-link'} onClick={() => { setPage('catalog'); setSelected(null); }}>Каталог</button>
          <button className={page === 'mine' ? 'nav-link active' : 'nav-link'} onClick={() => { setPage('mine'); setSelected(null); }}>Мои заявки <span className="nav-count">{mine.length}</span></button>
          {staffMode && <button className={page === 'admin' ? 'nav-link active' : 'nav-link'} onClick={() => { setPage('admin'); setSelected(null); }}>Заявки приюта</button>}
        </nav>
        <div className="header-actions">
          <button className="profile-button" onClick={() => setProfileOpen(true)}>Мои данные</button>
          <label className="staff-toggle">
            <input type="checkbox" checked={staffMode} onChange={event => { setStaffMode(event.target.checked); setPage(event.target.checked ? 'admin' : 'catalog'); }} />
            <ShieldCheck size={17} /> <span>Режим сотрудника</span>
          </label>
        </div>
      </header>

      <main>
        {page === 'catalog' && !selected && <>
          <section className="hero">
            <div className="hero-copy">
              <span className="eyebrow"><Heart size={14} fill="currentColor" /> ДОМ НАЧИНАЕТСЯ С ДРУЖБЫ</span>
              <h1>У каждого хвостика<br /><em>есть своя история.</em></h1>
              <p>А впереди может быть ваша общая. Познакомьтесь с теми, кто ждёт заботливого человека.</p>
              <button className="primary-btn" onClick={() => document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' })}>Найти друга <span>↗</span></button>
            </div>
            <div className="hero-art">
              <div className="hero-blob"></div>
              <img src="https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=900" alt="Собака из приюта" />
              <div className="hero-note"><span>♥</span><div><b>12 хвостиков</b><small>ищут свой дом</small></div></div>
            </div>
            <div className="hero-bottom">МАЛЕНЬКИЙ ШАГ ДЛЯ ВАС — ЦЕЛЫЙ МИР ДЛЯ НИХ <span>✳</span></div>
          </section>
          <section className="catalog-section" id="catalog">
            <div className="section-heading">
              <div><span className="eyebrow">НАШИ ПОДОПЕЧНЫЕ</span><h2>Знакомьтесь, это они</h2></div>
              <span className="results-count">{visibleAnimals.length} животных</span>
            </div>
            <div className="filters">
              <div className="search-box"><Search size={17} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Найти по кличке..." /></div>
              <div className="filter-control"><SlidersHorizontal size={16} />
                <select value={kind} onChange={e => setKind(e.target.value as 'Все' | AnimalKind)}>
                  <option value="Все">Все животные</option><option value="Кошка">Кошки</option><option value="Собака">Собаки</option><option value="Другое">Другие</option>
                </select>
              </div>
              <select className="age-select" value={age} onChange={e => setAge(e.target.value as AgeFilter)}>
                <option value="all">Любой возраст</option><option value="baby">До 1 года</option><option value="adult">1–5 лет</option><option value="senior">Старше 5 лет</option>
              </select>
            </div>
            <div className="animal-grid">
              {visibleAnimals.map(animal => <article className="animal-card" key={animal.id}>
                <button className="animal-photo" onClick={() => setSelected(animal)}>
                  <img src={animal.image} alt={animal.name} loading="lazy" />
                  <span className={`status-pill ${animal.status === 'Доступно' ? 'available' : 'unavailable'}`}>{animal.status}</span>
                  <span className="photo-arrow">↗</span>
                </button>
                <div className="animal-info">
                  <div className="animal-title"><h3>{animal.name}</h3><span>{animal.sex === 'Девочка' ? '♀' : '♂'}</span></div>
                  <p>{animal.kind} · {animal.age < 1 ? `${Math.round(animal.age * 12)} мес.` : `${animal.age} лет`}</p>
                  <button className="text-btn" onClick={() => setSelected(animal)}>Познакомиться <span>→</span></button>
                </div>
              </article>)}
            </div>
            {visibleAnimals.length === 0 && <div className="empty-state">По вашему запросу никого не нашли. Попробуйте изменить фильтры.</div>}
          </section>
        </>}

        {page === 'catalog' && selected && <section className="detail-view">
          <button className="back-btn" onClick={() => setSelected(null)}>← Назад к каталогу</button>
          <div className="detail-card">
            <img className="detail-image" src={selected.image} alt={selected.name} />
            <div className="detail-content">
              <span className="eyebrow">ДАВАЙТЕ ЗНАКОМИТЬСЯ</span><h2>{selected.name}</h2>
              <p className="detail-meta">{selected.kind} · {selected.age} лет · {selected.sex}</p>
              <span className={`status-pill ${selected.status === 'Доступно' ? 'available' : 'unavailable'}`}>{selected.status}</span>
              <p className="detail-description">{selected.description}</p>
              {selected.status === 'Доступно' ? <form className="application-form" onSubmit={e => { e.preventDefault(); submitApplication(selected, e.currentTarget); }}>
                <h3>Заявка на знакомство</h3>
                <label>Ваше ФИО<input name="fullName" defaultValue={profile.fullName} placeholder="Например, Анна Иванова" required /></label>
                <label>Номер телефона<input name="phone" defaultValue={profile.phone} placeholder="+7 700 000 00 00" required /></label>
                <label>Почему хотите взять питомца?<textarea name="reason" minLength={30} placeholder="Расскажите немного о себе и будущем доме (минимум 30 символов)" required /></label>
                <fieldset><legend>Был ли у вас опыт содержания животных?</legend>
                  <label className="radio-label"><input type="radio" name="experience" value="yes" required /> Да</label>
                  <label className="radio-label"><input type="radio" name="experience" value="no" required /> Нет</label>
                </fieldset>
                <button className="primary-btn full-btn" type="submit">Отправить заявку <span>↗</span></button>
              </form> : <p className="notice">Сейчас {selected.name} уже не ищет новые заявки. Спасибо за понимание!</p>}
            </div>
          </div>
        </section>}

        {page === 'mine' && <section className="content-page">
          <span className="eyebrow">ВАШИ ШАГИ К ДРУЖБЕ</span><h2>Мои заявки</h2>
          {!profile.phone && <div className="empty-state">Сначала отправьте заявку из каталога, чтобы увидеть её здесь.</div>}
          {mine.length === 0 && profile.phone && <div className="empty-state">Пока заявок нет. Загляните в каталог и познакомьтесь с питомцами.</div>}
          <div className="application-list">{mine.map(app => <ApplicationRow key={app.id} app={app} />)}</div>
        </section>}

        {page === 'admin' && staffMode && <section className="content-page">
          <span className="eyebrow">ПАНЕЛЬ ПРИЮТА</span><h2>Управление заявками</h2>
          <div className="admin-stats"><div><b>{applications.length}</b><span>Всего заявок</span></div><div><b>{applications.filter(a => a.status === 'На рассмотрении').length}</b><span>Ожидают решения</span></div><div><b>{animals.filter(a => a.status === 'Доступно').length}</b><span>Ищут дом</span></div></div>
          {applications.length === 0 && <div className="empty-state">Заявок пока нет. Они появятся после заполнения формы посетителем.</div>}
          <div className="admin-list">{applications.map(app => {
            const animal = animals.find(a => a.id === app.animalId);
            return <article className="admin-card" key={app.id}>
              <div className="admin-card-top"><div><span className="eyebrow">{app.animalName}</span><h3>{app.fullName}</h3><p>{app.phone}</p></div><Status status={app.status} /></div>
              <p className="admin-reason">«{app.reason}»</p><p className="muted">Опыт содержания: {app.hadExperience ? 'Да' : 'Нет'}</p>
              <div className="admin-actions">
                {app.status === 'На рассмотрении' && <><button className="primary-btn small" onClick={() => handleApprove(app.id)}>Одобрить</button><button className="secondary-btn" onClick={() => { setApplications(current => rejectApplication(current, app.id)); setToast('Заявка отклонена.'); }}>Отклонить</button></>}
                {app.status === 'Одобрена' && <><button className="secondary-btn" onClick={() => handleCancel(app.id)}>Отменить одобрение</button>{animal?.status === 'Зарезервировано' && <button className="primary-btn small" onClick={() => handleAdopted(animal.id)}>Забрали</button>}</>}
              </div>
            </article>;
          })}</div>
        </section>}
      </main>

      <footer><div className="footer-brand"><PawPrint size={20} /> petshelter</div><p>Каждому хвостику — свой дом. © 2026</p><span>Сделано с заботой ♡</span></footer>

      {toast && <div className="toast" role="status">{toast}<button onClick={() => setToast('')} aria-label="Закрыть"><X size={16} /></button></div>}
      {profileOpen && <div className="modal-backdrop" onClick={() => setProfileOpen(false)}><div className="modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setProfileOpen(false)}><X /></button><h3>Ваш профиль</h3><p>Данные сохраняются для следующих заявок.</p><label>ФИО<input value={profile.fullName} onChange={e => setProfile({ ...profile, fullName: e.target.value })} /></label><label>Телефон<input value={profile.phone} onChange={e => setProfile({ ...profile, phone: e.target.value })} /></label><button className="primary-btn full-btn" onClick={() => { setProfileOpen(false); setToast('Профиль сохранён.'); }}>Сохранить</button></div></div>}
    </div>
  );
}

function Status({ status }: { status: AdoptionApplication['status'] }) {
  const cls = status === 'Одобрена' ? 'approved' : status === 'Отклонена' ? 'rejected' : 'pending';
  return <span className={`status-pill ${cls}`}>{status}</span>;
}

function ApplicationRow({ app }: { app: AdoptionApplication }) {
  return <article className="my-application"><div><span className="eyebrow">ПИТОМЕЦ</span><h3>{app.animalName}</h3><p>{new Date(app.createdAt).toLocaleDateString('ru-RU')}</p></div><Status status={app.status} /></article>;
}
