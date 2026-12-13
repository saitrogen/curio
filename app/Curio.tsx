'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type Lesson = {
  id: string; title: string; channel: string; topic: string; min: number | null;
  img?: string; goal?: string; q?: string; choices?: string[]; why?: string;
  description?: string;
  short?: boolean; local?: boolean; imported?: boolean;
};
type Props = { lessons: Lesson[]; icons: Record<string, string> };
type Store = { saved: string[]; history: string[]; passed: string[] };
type Page = 'Discover' | 'Shorts' | 'Saved' | 'History';
const initial: Store = { saved: [], history: [], passed: [] };
const topicStyles: Record<string, [string, string]> = {
  Science: ['Atom', '#63d6bc'], Math: ['Calculator', '#9cafff'], History: ['Landmark', '#ffbd75'],
  Space: ['Orbit', '#c59aff'], Technology: ['Cpu', '#6acdfb'], Economics: ['ChartNoAxesCombined', '#a5dc8a'],
  Humanities: ['BookOpen', '#fea5bc'], 'Life skills': ['Lightbulb', '#e6d86e'],
};
const views: Record<Page, string> = { Discover: 'Compass', Shorts: 'Clapperboard', Saved: 'Bookmark', History: 'History' };
const duration = (lesson: Lesson) => lesson.min == null ? 'YouTube' : lesson.min < 1 ? `${Math.round(lesson.min * 60)} sec` : `${Math.ceil(lesson.min)} min`;
const isShort = (lesson: Lesson) => lesson.short || (lesson.min != null && lesson.min <= 3);
const safeId = (lesson: Lesson) => lesson.id === 'nasa' || (lesson.local ? /^[\w-]+$/.test(lesson.id) : /^[\w-]{11}$/.test(lesson.id));
const thumb = (lesson: Lesson) => {
  if (lesson.local) return `/clips/${lesson.id}.jpg`;
  if (lesson.imported) return `https://i.ytimg.com/vi/${lesson.id}/hqdefault.jpg`;
  const img = lesson.img && /^[\w-]+$/.test(lesson.img) ? lesson.img : 'study';
  return `/img/${img}${['curve', 'network', 'phage'].includes(img) ? '.svg' : '.jpg'}`;
};
function Video({ current, autoPlay }: { current: Lesson; autoPlay: boolean }) {
  return current.local ? <video key={current.id} controls playsInline autoPlay={autoPlay} muted src={`/clips/${current.id}.webm`}/> : current.id === 'nasa' ? <video key={current.id} controls playsInline autoPlay={autoPlay} muted src="/black-hole.webm"><track kind="captions" src="/disk.vtt" srcLang="en" label="English" default/></video> : <iframe key={current.id} title={current.title} src={`https://www.youtube-nocookie.com/embed/${current.id}?autoplay=${autoPlay ? 1 : 0}&rel=0`} referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>
}

function readStore(): Store {
  try {
    const parsed = JSON.parse(localStorage.getItem('curio1') || '{}');
    const list = (key: keyof Store) => Array.isArray(parsed[key]) ? parsed[key].filter((v: unknown) => typeof v === 'string') : [];
    return { saved: list('saved'), history: list('history'), passed: list('passed') };
  } catch { return initial; }
}

export default function Curio({ lessons: inputLessons, icons }: Props) {
  const lessons = useMemo(() => inputLessons.filter(safeId), [inputLessons]);
  const [store, setStore] = useState<Store>(initial);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState<Page>('Discover');
  const [showFeed, setShowFeed] = useState(false);
  const [activeShort, setActiveShort] = useState(0);
  const [playingShort, setPlayingShort] = useState<string | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const [topic, setTopic] = useState('All');
  const [slide, setSlide] = useState(0);
  const [search, setSearch] = useState('');
  const [lengthFilter, setLengthFilter] = useState('all');
  const [progress, setProgress] = useState('all');
  const [pendingLength, setPendingLength] = useState('all');
  const [pendingProgress, setPendingProgress] = useState('all');
  const [current, setCurrent] = useState<Lesson | null>(null);
  const [order, setOrder] = useState<number[]>([0, 1, 2]);
  const [answer, setAnswer] = useState<number | null>(null);
  const [passedNow, setPassedNow] = useState(false);
  const playerRef = useRef<HTMLDialogElement>(null);
  const filterRef = useRef<HTMLDialogElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => { setStore(readStore()); setReady(true); }, []);
  useEffect(() => { if (ready) { try { localStorage.setItem('curio1', JSON.stringify(store)); } catch {} } }, [store, ready]);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.key === '/' && !document.querySelector('dialog[open]') && document.activeElement !== searchRef.current) {
        event.preventDefault(); searchRef.current?.focus();
      }
    };
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  }, []);
  useEffect(() => { document.body.classList.toggle('shorts', page === 'Shorts'); return () => document.body.classList.remove('shorts'); }, [page]);
  useEffect(() => {
    const dialog = playerRef.current;
    if (current && dialog && !dialog.open) dialog.showModal();
    if (current && dialog) dialog.scrollTop = 0;
  }, [current]);
  const Icon = ({ name }: { name: string }) => icons[name] ? <span aria-hidden="true" style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: icons[name] }} /> : null;
  const byId = useCallback((id: string) => lessons.find(item => item.id === id), [lessons]);
  const featured = ['nasa', 'hO1tzmi1V5g', '8jPQjjsBbIc', 'udFxKZRyQt4'].map(byId).filter((l): l is Lesson => Boolean(l));
  const allTopics = ['All', ...Object.keys(topicStyles), ...Array.from(new Set(lessons.map(l => l.topic))).filter(t => t && t !== 'All' && !Object.hasOwn(topicStyles, t))];
  const list = (page === 'Shorts' ? lessons.filter(isShort) : page === 'Discover' ? lessons : store[page.toLowerCase() as 'saved' | 'history'].map(byId).filter((l): l is Lesson => Boolean(l)))
    .filter(l => (topic === 'All' || l.topic === topic) && [l.title, l.channel, l.topic, l.goal].join(' ').toLowerCase().includes(search.trim().toLowerCase()) &&
      (lengthFilter === 'all' || (lengthFilter === 'short' ? l.min != null && l.min < 10 : l.min != null && l.min >= 10)) &&
      (progress === 'all' || (progress === 'new' ? !store.history.includes(l.id) : progress === 'passed' ? store.passed.includes(l.id) : Boolean(l.choices?.length) && !store.passed.includes(l.id))));
  const feedKey = JSON.stringify(list.map(lesson => lesson.id));
  useEffect(() => {
    if (!showFeed) return;
    setActiveShort(0);
    setPlayingShort(null);
    feedRef.current?.scrollTo({ top: 0 });
  }, [feedKey, showFeed]);
  const filterCount = Number(lengthFilter !== 'all') + Number(progress !== 'all');
  const home = page === 'Discover' && !search && !filterCount && topic === 'All';
  const hero = featured[slide % Math.max(featured.length, 1)];
  const goPage = (next: Page) => { setPage(next); setShowFeed(false); setPlayingShort(null); setTopic('All'); setSearch(''); setLengthFilter('all'); setProgress('all'); setSlide(0); window.scrollTo(0, 0); };
  const toggleSave = (id: string) => setStore(s => ({ ...s, saved: s.saved.includes(id) ? s.saved.filter(v => v !== id) : [id, ...s.saved] }));
  const openLesson = (lesson: Lesson) => {
    setPlayingShort(null);
    setStore(s => ({ ...s, history: [lesson.id, ...s.history.filter(v => v !== lesson.id)] }));
    const next = [0, 1, 2];
    for (let i = next.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [next[i], next[j]] = [next[j], next[i]]; }
    setOrder(next); setAnswer(null); setPassedNow(false); setCurrent(lesson);
  };
  const Bookmark = ({ lesson, big = false }: { lesson: Lesson; big?: boolean }) => {
    const saved = store.saved.includes(lesson.id);
    return <button type="button" onClick={() => toggleSave(lesson.id)} className={`${big ? 'secondary' : 'save'} ${saved ? 'marked' : ''}`} aria-label={saved ? 'Remove from saved' : 'Save video'} title={saved ? 'Remove from saved' : 'Save video'}><Icon name="Bookmark" />{big && (saved ? 'Saved' : 'Save')}</button>;
  };
  const sequence = page === 'Shorts' ? list : [];
  const currentIndex = current ? sequence.findIndex(l => l.id === current.id) : -1;
  const selectAnswer = (index: number) => {
    if (!current) return;
    setAnswer(index);
    if (index === 0) { setPassedNow(true); setStore(s => s.passed.includes(current.id) ? s : { ...s, passed: [...s.passed, current.id] }); }
  };
  return <>
    <header><div className="wrap bar">
      <button className="brand" onClick={() => goPage('Discover')}><svg viewBox="0 0 42 42" width="40" height="40" fill="none" aria-hidden="true"><path fill="#ff683d" d="M6 8Q6 0 14 4L37 17Q44 21 37 25L14 38Q6 42 6 34Z"/><path d="M15 14L27 21 15 28Z" fill="#121212"/></svg>Curio</button>
      <nav>{(Object.entries(views) as [Page, string][]).map(([p, icon]) => <button key={p} className={p === page ? 'active' : ''} onClick={() => goPage(p)}><Icon name={icon}/>{p}</button>)}</nav>
      <label className="search"><span id="glass"><Icon name="Search"/></span><input ref={searchRef} type="search" placeholder="Search videos, topics, channels" aria-label="Search videos" value={search} onChange={e => setSearch(e.target.value)}/><kbd>/</kbd></label>
      <button id="random" title="Surprise me" aria-label="Surprise me" disabled={!list.length} onClick={() => openLesson(list[Math.floor(Math.random() * list.length)])}><Icon name="Shuffle"/><span>Surprise me</span></button>
    </div></header>
    <main className="wrap">
      <section id="hero" aria-label="Featured videos">{home && hero && <>
        {hero.img === 'hole' && <img className="sky" src="/img/galaxy.jpg" alt=""/>}<img fetchPriority="high" className={`art ${hero.img || ''}`} src={thumb(hero)} alt=""/><div className="shade"/>
        <div className="copy"><div className="kicker"><Icon name="Sparkles"/>Featured pick</div><h1>{hero.title}</h1><div className="meta">{hero.channel} · <span><Icon name="Clock3"/> {duration(hero)}</span></div><div className="actions"><button className="primary" onClick={() => openLesson(hero)}><Icon name="Play"/> Watch now</button><Bookmark lesson={hero} big/></div></div>
        <div className="dots">{featured.map((l, i) => <button key={l.id} aria-label={`Featured video ${i + 1}`} onClick={() => setSlide(i)} className={slide === i ? 'active' : ''}/>)}</div>
        <div className="arrows"><button aria-label="Previous pick" onClick={() => setSlide((slide + featured.length - 1) % featured.length)}><Icon name="ChevronLeft"/></button><button aria-label="Next pick" onClick={() => setSlide((slide + 1) % featured.length)}><Icon name="ChevronRight"/></button></div>
      </>}</section>
      <div className="sectionHead"><h2>{search ? 'Search results' : ({ Discover: 'Explore videos', Shorts: 'Shorts', Saved: 'Saved videos', History: 'Watch history' })[page]}</h2><button id="filter" onClick={() => { setPendingLength(lengthFilter); setPendingProgress(progress); filterRef.current?.showModal(); }}><Icon name="SlidersHorizontal"/>Filters{filterCount ? ` (${filterCount})` : ''}</button></div>
      {page === 'Shorts' && list.length > 0 && <div className="short-controls">
        <button className="secondary" onClick={() => setShowFeed(!showFeed)}>{showFeed ? 'Show grid' : 'Open Shorts feed'}</button>
        {showFeed && <span>Scroll to move between clips</span>}
      </div>}
      <div id="topics">{allTopics.map(t => <button key={t} className={topic === t ? 'active' : ''} onClick={() => setTopic(t)}>{t !== 'All' && <Icon name={(topicStyles[t] || ['BookOpen'])[0]}/>} {t}</button>)}</div>
      {page === 'Shorts' && showFeed && list.length > 0 ? <div className="short-view">
        <div className="short-feed" ref={feedRef} tabIndex={0} aria-label="Scroll through Shorts" onScroll={event => {
          const feed = event.currentTarget;
          const index = Math.round(feed.scrollTop / feed.clientHeight);
          if (index !== activeShort) {
            setActiveShort(index);
            setPlayingShort(null);
          }
        }}>
          {list.map((lesson, index) => <section className="short-slide" key={lesson.id} aria-label={lesson.title}>
            <div className="short-media">
              {index === activeShort && playingShort === lesson.id && !current ? <Video current={lesson} autoPlay /> :
                <button className="short-poster" tabIndex={index === activeShort ? 0 : -1} aria-label={`Play ${lesson.title}`} onClick={() => {
                  setPlayingShort(lesson.id);
                  setStore(previous => ({ ...previous, history: [lesson.id, ...previous.history.filter(id => id !== lesson.id)] }));
                }}><img src={thumb(lesson)} loading="lazy" alt="" onError={e => { if (lesson.imported) e.currentTarget.src = '/img/study.jpg'; }}/><span><Icon name="Play"/> Play</span></button>}
            </div>
            <div className="short-caption"><h3>{lesson.title}</h3><p>{lesson.channel} · {duration(lesson)}</p><button className="secondary" tabIndex={index === activeShort ? 0 : -1} onClick={() => openLesson(lesson)}>Lesson details</button></div>
          </section>)}
        </div>
        <div className="short-nav">
          <button className="secondary" disabled={activeShort <= 0} onClick={() => feedRef.current?.scrollBy({ top: -feedRef.current.clientHeight, behavior: 'smooth' })}>Previous</button>
          <span>{Math.min(activeShort + 1, list.length)} of {list.length}</span>
          <button className="secondary" disabled={activeShort >= list.length - 1} onClick={() => feedRef.current?.scrollBy({ top: feedRef.current.clientHeight, behavior: 'smooth' })}>Next</button>
        </div>
      </div> : <div id="grid">{list.filter(l => !home || l.id !== hero?.id).map(l => <article key={l.id}>
        <button className="card" onClick={() => openLesson(l)}><div className="thumb"><img src={thumb(l)} alt="" loading="lazy" onError={e => { if (l.imported) e.currentTarget.src = '/img/study.jpg'; }}/><span className="time">{duration(l)}</span></div><div className="info" style={{color: (topicStyles[l.topic] || ['BookOpen', '#ffc584'])[1]}}><Icon name={(topicStyles[l.topic] || ['BookOpen'])[0]}/> {l.topic}{store.passed.includes(l.id) ? ' · Quiz passed' : ''}</div><h3>{l.title}</h3><div className="channel">{l.channel}</div></button><Bookmark lesson={l}/>
      </article>)}{!list.filter(l => !home || l.id !== hero?.id).length && <div className="empty">{filterCount || search || topic !== 'All' ? 'No videos match these filters.' : page === 'Saved' ? 'Use the bookmark to save a video here.' : 'Videos you open will appear here.'}<button className="secondary" onClick={() => goPage('Discover')}>Explore all videos</button></div>}</div>}
      <div id="notice" role="status"/><footer>Times are approximate · Progress stays on this device · <a href="https://mathsido.in/">Mathsido</a></footer>
    </main>
    <dialog id="player" ref={playerRef} onClose={() => setCurrent(null)}>{current && <>
      <div className="row"><div className="kicker">{current.topic} · {duration(current)}</div><button className="round" aria-label="Close lesson" onClick={() => playerRef.current?.close()}><Icon name="X"/></button></div>
      <Video current={current} autoPlay />
      {currentIndex >= 0 && <div className="sequence"><button disabled={currentIndex === 0} onClick={() => openLesson(sequence[currentIndex - 1])}><Icon name="ChevronLeft"/> Previous</button><span>{currentIndex + 1} of {sequence.length}</span><button disabled={currentIndex === sequence.length - 1} onClick={() => openLesson(sequence[currentIndex + 1])}>Next <Icon name="ChevronRight"/></button></div>}
      <h2>{current.title}</h2><p>{current.channel}</p><div className="row"><div id="saveSlot"><Bookmark lesson={current} big/></div>{!current.local && (current.id === 'nasa' ? <a href="https://svs.gsfc.nasa.gov/13326/" target="_blank" rel="noopener noreferrer">NASA Goddard / Jeremy Schnittman ↗</a> : <a href={`https://www.youtube.com/watch?v=${current.id}`} target="_blank" rel="noopener noreferrer">Open on YouTube <Icon name="ArrowUpRight"/></a>)}</div>
      {current.description && <details className="video-description"><summary>Description from YouTube</summary><p>{current.description}</p></details>}
      {current.imported || !current.choices?.length ? <div className="quiz"><h3>Think it through</h3><p>What is one idea you could explain to a friend? Give an example in your own words.</p></div> : <><p>{current.goal}</p><div className="quiz"><div className="info"><Icon name="Lightbulb"/> Quick check {store.passed.includes(current.id) ? '· Passed' : ''}</div><h3>{current.q}</h3>{order.filter(i => i < current.choices!.length).map(i => <button key={i} disabled={passedNow} className={answer === i ? (i === 0 ? 'correct' : 'wrong') : ''} onClick={() => selectAnswer(i)}>{current.choices![i]}</button>)}<p aria-live="polite">{answer === null ? '' : answer === 0 ? `Correct! ${current.why || ''}` : `Try again. ${current.goal || ''}`}</p></div></>}
    </>}</dialog>
    <dialog id="filters" ref={filterRef}><form onSubmit={e => { e.preventDefault(); setLengthFilter(pendingLength); setProgress(pendingProgress); filterRef.current?.close(); }}><div className="row"><h2>Filters</h2><button type="button" aria-label="Close" onClick={() => filterRef.current?.close()}>✕</button></div><label>Lesson length<select id="length" value={pendingLength} onChange={e => setPendingLength(e.target.value)}><option value="all">Any length</option><option value="short">Under 10 minutes</option><option value="long">10 minutes or more</option></select></label><label>Progress<select id="progress" value={pendingProgress} onChange={e => setPendingProgress(e.target.value)}><option value="all">Any progress</option><option value="new">Unopened</option><option value="passed">Quiz passed</option><option value="todo">Quiz remaining</option></select></label><div className="row"><button type="button" onClick={() => { setLengthFilter('all'); setProgress('all'); filterRef.current?.close(); }}>Reset</button><button type="submit" className="primary">Apply filters</button></div></form></dialog>
  </>;
}
