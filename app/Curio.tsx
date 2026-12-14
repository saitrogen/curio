'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { channelKey, channelLinks, featuredChannels, describeChannel } from './channels';
import Suggest from './Suggest';
import { PlaylistCards, ChannelCards, DiscoveryPaths } from './DiscoveryCards';

export type Lesson = {
  id: string; title: string; channel: string; topic: string; min: number | null;
  img?: string; goal?: string;
  description?: string;
  collections?: Record<string, number>;
  channelId?: string;
  short?: boolean; local?: boolean; imported?: boolean;
};
export type Playlist = { id: string; title: string; institution?: string; topic: string; description?: string; url?: string; videoIds: string[] };
type Props = { lessons: Lesson[]; icons: Record<string, string>; playlists?: Playlist[] };
type Store = { saved: string[]; history: string[] };
type Page = 'Discover' | 'Shorts' | 'Categories' | 'Playlists' | 'Channels' | 'Saved' | 'History' | 'Suggest';
const initial: Store = { saved: [], history: [] };
const topicStyles: Record<string, [string, string]> = {
  Science: ['Atom', '#63d6bc'], Math: ['Calculator', '#9cafff'], History: ['Landmark', '#ffbd75'],
  Space: ['Orbit', '#c59aff'], Technology: ['Cpu', '#6acdfb'], Economics: ['ChartNoAxesCombined', '#a5dc8a'],
  Humanities: ['BookOpen', '#fea5bc'], 'Life skills': ['Lightbulb', '#e6d86e'],
};
const views: Record<Page, string> = { Discover: 'Compass', Shorts: 'Clapperboard', Categories: 'Atom', Playlists: 'Play', Channels: 'BookOpen', Saved: 'Bookmark', History: 'History', Suggest: 'Lightbulb' };
const viewLabels: Record<Page, string> = { Discover: 'Discover', Shorts: 'Shorts', Categories: 'Categories', Playlists: 'Playlists', Channels: 'Channels', Saved: 'Saved', History: 'History', Suggest: 'Suggest a link' };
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
    return { saved: list('saved'), history: list('history') };
  } catch { return initial; }
}

export default function Curio({ lessons: inputLessons, icons, playlists = [] }: Props) {
  const lessons = useMemo(() => inputLessons.filter(safeId), [inputLessons]);
  const [store, setStore] = useState<Store>(initial);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState<Page>('Discover');
  const [visibleCount, setVisibleCount] = useState(36);
  const [activePlaylist, setActivePlaylist] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [channelKind, setChannelKind] = useState('All');
  const [channelMode, setChannelMode] = useState<'grid' | 'list'>('grid');
  const [activeChannel, setActiveChannel] = useState<string | null>(null);
  const [showFeed, setShowFeed] = useState(false);
  const [activeShort, setActiveShort] = useState(0);
  const [playingShort, setPlayingShort] = useState<string | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const [topic, setTopic] = useState('All');
  const [slide, setSlide] = useState(0);
  const [search, setSearch] = useState('');
  const [lengthFilter, setLengthFilter] = useState('all');
  const [pendingLength, setPendingLength] = useState('all');
  const [current, setCurrent] = useState<Lesson | null>(null);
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
  const channels = useMemo(() => {
    const grouped = new Map<string, Lesson[]>();
    for (const video of lessons) {
      const key = channelKey(video.channel);
      const videos = grouped.get(key);
      if (videos) videos.push(video);
      else grouped.set(key, [video]);
    }
    const order = (key: string) => featuredChannels.includes(key) ? featuredChannels.indexOf(key) : featuredChannels.length;
    return Array.from(grouped, ([key, videos]) => {
      const topics = Array.from(new Set(videos.map(video => video.topic)));
      return {
        key, videos, name: videos[0].channel.split(' · ')[0].trim(),
        channelId: videos.find(video => video.channelId)?.channelId,
        count: videos.length, image: thumb(videos[0]), topics,
        ...describeChannel(key, topics, videos.some(video => Boolean(video.collections))),
      };
    }).sort((a, b) => order(a.key) - order(b.key) || a.name.localeCompare(b.name));
  }, [lessons]);
  const selectedChannel = channels.find(channel => channel.key === activeChannel);
  const creatorUrl = selectedChannel?.channelId
    ? `https://www.youtube.com/channel/${selectedChannel.channelId}`
    : selectedChannel && Object.hasOwn(channelLinks, selectedChannel.key) ? channelLinks[selectedChannel.key] : undefined;
  const channelDirectory = page === 'Channels' && !selectedChannel;
  const channelKinds = ['All', ...new Set(channels.map(channel => channel.kind))];
  const matches = (value: string) => value.toLowerCase().includes(search.trim().toLowerCase());
  const matchingChannels = channels.filter(channel =>
    (channelKind === 'All' || channel.kind === channelKind)
    && matches([channel.name, channel.description, ...channel.topics].join(' ')));
  const matchingPlaylists = playlists.filter(playlist =>
    matches([playlist.title, playlist.institution, playlist.topic, playlist.description].join(' ')));
  const imageFor = (playlist: Playlist) => {
    const first = byId(playlist.videoIds[0]);
    return first ? thumb(first) : undefined;
  };
  const starterPlaylists = [
    playlists.find(playlist => playlist.id === 'coding-grade-5') ?? playlists.find(playlist => playlist.title.toLowerCase().includes('scratch')),
    playlists.find(playlist => playlist.id === 'build'),
    playlists.find(playlist => playlist.id === 'life'),
  ].filter((playlist): playlist is Playlist => Boolean(playlist));
  const categoryVideoIds = new Set(lessons.filter(video => video.topic === activeCategory).map(video => video.id));
  const categoryPlaylists = playlists.filter(playlist => playlist.videoIds.some(id => categoryVideoIds.has(id)));
  const channelVideoIds = new Set(selectedChannel?.videos.map(video => video.id));
  const channelPlaylists = playlists.filter(playlist => playlist.videoIds.some(id => channelVideoIds.has(id)));
  const featuredCreators = ['cs50', 'science buddies', 'ted-ed'].flatMap(key => channels.filter(channel => channel.key === key));
  const allTopics = ['All', ...Object.keys(topicStyles), ...Array.from(new Set(lessons.map(l => l.topic))).filter(t => t && t !== 'All' && !Object.hasOwn(topicStyles, t))];
  const selectedPlaylist = playlists.find(p => p.id === activePlaylist);
  const playlistVideos = selectedPlaylist?.videoIds.map(byId).filter((l): l is Lesson => Boolean(l)) ?? [];
  const categories = allTopics.filter(t => t !== 'All').map(name => ({ name, videos: lessons.filter(l => l.topic === name) })).filter(c => c.videos.length);
  const directory = (page === 'Categories' && !activeCategory) || (page === 'Playlists' && !selectedPlaylist);
  const list = (page === 'Shorts' ? lessons.filter(isShort) : page === 'Discover' ? lessons : page === 'Categories' ? lessons.filter(l => l.topic === activeCategory) : page === 'Playlists' ? playlistVideos : page === 'Channels' ? selectedChannel?.videos ?? [] : page === 'Saved' || page === 'History' ? store[page.toLowerCase() as 'saved' | 'history'].map(byId).filter((l): l is Lesson => Boolean(l)) : [])
    .filter(l => (topic === 'All' || l.topic === topic) && [l.title, l.channel, l.topic, l.goal].join(' ').toLowerCase().includes(search.trim().toLowerCase()) &&
      (lengthFilter === 'all' || (lengthFilter === 'short' ? l.min != null && l.min < 10 : l.min != null && l.min >= 10)));
  useEffect(() => setVisibleCount(36), [page, search, activeCategory, activePlaylist, activeChannel, topic, lengthFilter]);
  const feedKey = JSON.stringify(list.map(lesson => lesson.id));
  useEffect(() => {
    if (!showFeed) return;
    setActiveShort(0);
    setPlayingShort(null);
    feedRef.current?.scrollTo({ top: 0 });
  }, [feedKey, showFeed]);
  const filterCount = Number(lengthFilter !== 'all');
  const home = page === 'Discover' && !search && !filterCount && topic === 'All';
  const hero = featured[slide % Math.max(featured.length, 1)];
  const goPage = (next: Page) => { setPage(next); setChannelKind('All'); setActiveChannel(null); setActivePlaylist(null); setActiveCategory(null); setShowFeed(false); setPlayingShort(null); setTopic('All'); setSearch(''); setLengthFilter('all'); setSlide(0); window.scrollTo(0, 0); };
  const openChannel = (name: string) => {
    playerRef.current?.close();
    goPage('Channels');
    setActiveChannel(channelKey(name));
  };
  const openPlaylist = (id: string) => {
    goPage('Playlists');
    setActivePlaylist(id);
  };
  const openCategory = (name: string) => {
    goPage('Categories');
    setActiveCategory(name);
  };
  const openPath = (id: string) => {
    if (id === 'shorts') {
      goPage('Shorts');
      setShowFeed(true);
    } else if (id === 'projects') {
      if (playlists.some(playlist => playlist.id === 'coding-grade-5')) openPlaylist('coding-grade-5');
      else openCategory('Build & experiment');
    } else if (id === 'courses') {
      goPage('Playlists');
    } else {
      goPage('Channels');
    }
  };
  const toggleSave = (id: string) => setStore(s => ({ ...s, saved: s.saved.includes(id) ? s.saved.filter(v => v !== id) : [id, ...s.saved] }));
  const openLesson = (lesson: Lesson) => {
    setPlayingShort(null);
    setStore(s => ({ ...s, history: [lesson.id, ...s.history.filter(v => v !== lesson.id)] }));
    setCurrent(lesson);
  };
  const Bookmark = ({ lesson, big = false }: { lesson: Lesson; big?: boolean }) => {
    const saved = store.saved.includes(lesson.id);
    return <button type="button" onClick={() => toggleSave(lesson.id)} className={`${big ? 'secondary' : 'save'} ${saved ? 'marked' : ''}`} aria-label={saved ? 'Remove from saved' : 'Save video'} title={saved ? 'Remove from saved' : 'Save video'}><Icon name="Bookmark" />{big && (saved ? 'Saved' : 'Save')}</button>;
  };
  const gridVideos = list.filter(video => !home || video.id !== hero?.id);
  const Shelf = ({ title, items }: { title: string; items: Playlist[] }) => items.length > 0 && (
    <section className="browse-shelf" aria-label={title}>
      <div className="shelf-heading"><h2>{title}</h2><button onClick={() => goPage('Playlists')}>All playlists <Icon name="ChevronRight"/></button></div>
      <PlaylistCards playlists={items} imageFor={imageFor} onOpen={openPlaylist}/>
    </section>
  );
  const sequence = page === 'Shorts' || page === 'Playlists' ? list : [];
  const currentIndex = current ? sequence.findIndex(l => l.id === current.id) : -1;
  const related = current ? lessons.filter(video => video.id !== current.id && video.topic === current.topic).slice(0, 3) : [];
  return <>
    <header><div className="wrap bar">
      <button className="brand" onClick={() => goPage('Discover')}><svg viewBox="0 0 42 42" width="40" height="40" fill="none" aria-hidden="true"><path fill="#ff683d" d="M6 8Q6 0 14 4L37 17Q44 21 37 25L14 38Q6 42 6 34Z"/><path d="M15 14L27 21 15 28Z" fill="#121212"/></svg>Curio</button>
      <nav aria-label="Main navigation">{(Object.entries(views) as [Page, string][]).map(([p, icon]) => <button key={p} aria-current={p === page ? 'page' : undefined} className={p === page ? 'active' : ''} onClick={() => goPage(p)}><Icon name={icon}/>{viewLabels[p]}</button>)}</nav>
      <label className="search"><span id="glass"><Icon name="Search"/></span><input ref={searchRef} type="search" placeholder={channelDirectory ? 'Search channels' : page === 'Categories' && !activeCategory ? 'Search categories' : page === 'Playlists' && !selectedPlaylist ? 'Search playlists' : 'Search videos, topics, channels'} aria-label={channelDirectory ? 'Search channels' : page === 'Categories' && !activeCategory ? 'Search categories' : page === 'Playlists' && !selectedPlaylist ? 'Search playlists' : 'Search videos'} value={search} onChange={e => setSearch(e.target.value)}/><kbd>/</kbd></label>
      <button id="random" title="Surprise me" aria-label="Surprise me" disabled={!(directory ? lessons.length : list.length)} onClick={() => { const pool = directory ? lessons : list; openLesson(pool[Math.floor(Math.random() * pool.length)]); }}><Icon name="Shuffle"/><span>Surprise me</span></button>
    </div></header>
    <main className="wrap">
      {home && <>
        <DiscoveryPaths onPick={openPath}/>
        <Shelf title="Start with a playlist" items={starterPlaylists}/>
        <section className="browse-shelf" aria-label="Meet a creator">
          <div className="shelf-heading"><h2>Meet a creator</h2><button onClick={() => goPage('Channels')}>All channels <Icon name="ChevronRight"/></button></div>
          <ChannelCards channels={featuredCreators} onOpen={openChannel} mode="grid"/>
        </section>
      </>}
      <section id="hero" aria-label="Featured videos">{home && hero && <>
        {hero.img === 'hole' && <img className="sky" src="/img/galaxy.jpg" alt=""/>}<img fetchPriority="high" className={`art ${hero.img || ''}`} src={thumb(hero)} alt=""/><div className="shade"/>
        <div className="copy"><div className="kicker"><Icon name="Sparkles"/>Featured pick</div><h1>{hero.title}</h1><div className="meta">{hero.channel} · <span><Icon name="Clock3"/> {duration(hero)}</span></div><div className="actions"><button className="primary" onClick={() => openLesson(hero)}><Icon name="Play"/> Watch now</button><Bookmark lesson={hero} big/></div></div>
        <div className="dots">{featured.map((l, i) => <button key={l.id} aria-label={`Featured video ${i + 1}`} onClick={() => setSlide(i)} className={slide === i ? 'active' : ''}/>)}</div>
        <div className="arrows"><button aria-label="Previous pick" onClick={() => setSlide((slide + featured.length - 1) % featured.length)}><Icon name="ChevronLeft"/></button><button aria-label="Next pick" onClick={() => setSlide((slide + 1) % featured.length)}><Icon name="ChevronRight"/></button></div>
      </>}</section>
      {page === 'Suggest' ? <Suggest /> : page === 'Categories' && !activeCategory ? <>
        <div className="directory-heading"><div className="kicker">EXPLORE BY SUBJECT</div><h1>Categories</h1><p>Find something new to learn, one topic at a time.</p></div>
        <div className="category-grid">{categories.filter(c => c.name.toLowerCase().includes(search.trim().toLowerCase())).map(({name, videos}) => {
          const [icon, color] = topicStyles[name] || ['BookOpen', '#ffc584'];
          return <button key={name} className="category-card" onClick={() => openCategory(name)}>
            <span className="category-icon" style={{color}}><Icon name={icon}/></span><strong>{name}</strong><span>{videos.length} {videos.length === 1 ? 'video' : 'videos'}</span><span className="directory-arrow"><Icon name="ChevronRight"/></span>
          </button>;
        })}</div>
        {!categories.some(c => c.name.toLowerCase().includes(search.trim().toLowerCase())) && <p className="empty">No categories match your search.</p>}
      </> : page === 'Playlists' && !selectedPlaylist ? <>
        <div className="directory-heading"><div className="kicker">GO DEEPER</div><h1>Playlists</h1><p>Follow a collection from the first video to the last.</p></div>
        {matchingPlaylists.some(p => p.institution) && <section className="browse-shelf">
          <div className="shelf-heading"><h2>University courses</h2></div>
          <PlaylistCards playlists={matchingPlaylists.filter(p => p.institution)} imageFor={imageFor} onOpen={openPlaylist}/>
        </section>}
        {matchingPlaylists.some(p => !p.institution) && <section className="browse-shelf">
          <div className="shelf-heading"><h2>Topic collections</h2></div>
          <PlaylistCards playlists={matchingPlaylists.filter(p => !p.institution)} imageFor={imageFor} onOpen={openPlaylist}/>
        </section>}
        {matchingPlaylists.length === 0 && <p className="empty">No playlists match your search.</p>}
      </> : channelDirectory ? <>
        <div className="sectionHead"><h1 className="channel-title">Channels</h1></div>
        <div className="channel-controls">
          <div className="channel-kinds" aria-label="Channel types">
            {channelKinds.map(kind => <button key={kind} aria-pressed={channelKind === kind} onClick={() => setChannelKind(kind)}>{kind}</button>)}
          </div>
          <div className="channel-modes" aria-label="Channel layout">
            <button aria-pressed={channelMode === 'grid'} onClick={() => setChannelMode('grid')}>Cards</button>
            <button aria-pressed={channelMode === 'list'} onClick={() => setChannelMode('list')}>List</button>
          </div>
        </div>
        <ChannelCards channels={matchingChannels} onOpen={openChannel} mode={channelMode}/>
        {matchingChannels.length === 0 && <p className="empty">No channels match your search.</p>}
      </> : <>
      {page === 'Categories' && activeCategory && <div className="channel-hero directory-detail"><button onClick={() => goPage('Categories')}><Icon name="ChevronLeft"/> All categories</button><h1 className="channel-title">{activeCategory}</h1><p>{lessons.filter(l => l.topic === activeCategory).length} videos to explore</p></div>}
      {page === 'Categories' && activeCategory && !search && <Shelf title={`Playlists in ${activeCategory}`} items={categoryPlaylists}/> }
      {page === 'Playlists' && selectedPlaylist && <div className="channel-hero directory-detail"><button onClick={() => goPage('Playlists')}><Icon name="ChevronLeft"/> All playlists</button><div className="kicker">{selectedPlaylist.topic}{selectedPlaylist.institution ? ` · ${selectedPlaylist.institution}` : ''}</div><h1 className="channel-title">{selectedPlaylist.title}</h1>{selectedPlaylist.description && <p>{selectedPlaylist.description}</p>}<p>{playlistVideos.length} videos · Listed in playlist order</p>{selectedPlaylist.url && <a href={selectedPlaylist.url} target="_blank" rel="noopener noreferrer">Original YouTube playlist <Icon name="ArrowUpRight"/></a>}{playlistVideos.length > 0 && <button className="primary" onClick={() => openLesson(playlistVideos[0])}><Icon name="Play"/> Play first video</button>}</div>}
      {page === 'Channels' && selectedChannel && <div className="channel-hero">
        <button onClick={() => goPage('Channels')}><Icon name="ChevronLeft"/> All channels</button>
        <h1 className="channel-title">{selectedChannel.name}</h1>
        <p>{selectedChannel.description}</p>
        <p>{selectedChannel.kind} · {selectedChannel.videos.length} {selectedChannel.videos.length === 1 ? 'video' : 'videos'} on Curio</p>
        {creatorUrl && <a className="secondary" href={creatorUrl} target="_blank" rel="noopener noreferrer">YouTube channel <Icon name="ArrowUpRight"/></a>}
      </div>}
      {page === 'Channels' && selectedChannel && !search && <Shelf title="Playlists from this channel" items={channelPlaylists}/> }
      <div className="sectionHead"><h2>{search ? 'Search results' : ({ Discover: 'Explore videos', Shorts: 'Shorts', Categories: 'Videos', Playlists: 'Playlist videos', Channels: 'Videos', Saved: 'Saved videos', History: 'Watch history', Suggest: 'Suggest a link' })[page]}</h2><button id="filter" onClick={() => { setPendingLength(lengthFilter); filterRef.current?.showModal(); }}><Icon name="SlidersHorizontal"/>Filters{filterCount ? ` (${filterCount})` : ''}</button></div>
      {page === 'Shorts' && list.length > 0 && <div className="short-controls">
        <button className="secondary" onClick={() => setShowFeed(!showFeed)}>{showFeed ? 'Show grid' : 'Open Shorts feed'}</button>
        {showFeed && <span>Scroll to move between clips</span>}
      </div>}
      {page !== 'Categories' && page !== 'Playlists' && <div id="topics">{allTopics.map(t => <button key={t} className={topic === t ? 'active' : ''} onClick={() => setTopic(t)}>{t !== 'All' && <Icon name={(topicStyles[t] || ['BookOpen'])[0]}/>} {t}</button>)}</div>}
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
            <div className="short-caption"><h3>{lesson.title}</h3><p>{lesson.channel} · {duration(lesson)}</p><button className="secondary" tabIndex={index === activeShort ? 0 : -1} onClick={() => openLesson(lesson)}>Watch & details</button></div>
          </section>)}
        </div>
        <div className="short-nav">
          <button className="secondary" disabled={activeShort <= 0} onClick={() => feedRef.current?.scrollBy({ top: -feedRef.current.clientHeight, behavior: 'smooth' })}>Previous</button>
          <span>{Math.min(activeShort + 1, list.length)} of {list.length}</span>
          <button className="secondary" disabled={activeShort >= list.length - 1} onClick={() => feedRef.current?.scrollBy({ top: feedRef.current.clientHeight, behavior: 'smooth' })}>Next</button>
        </div>
      </div> : <div id="grid">{gridVideos.slice(0, visibleCount).map(l => <article key={l.id}>
        <button className="card" onClick={() => openLesson(l)}><div className="thumb">{page === 'Playlists' && selectedPlaylist && <span className="playlist-number">{playlistVideos.findIndex(v => v.id === l.id) + 1}</span>}<img src={thumb(l)} alt="" loading="lazy" onError={e => { if (l.imported) e.currentTarget.src = '/img/study.jpg'; }}/><span className="time">{duration(l)}</span></div><div className="info" style={{color: (topicStyles[l.topic] || ['BookOpen', '#ffc584'])[1]}}><Icon name={(topicStyles[l.topic] || ['BookOpen'])[0]}/> {l.topic}</div><h3>{l.title}</h3><div className="channel">{l.channel}</div></button><Bookmark lesson={l}/>
      </article>)}{!gridVideos.length && <div className="empty">{filterCount || search || topic !== 'All' ? 'No videos match these filters.' : page === 'Saved' ? 'Use the bookmark to save a video here.' : 'Videos you open will appear here.'}<button className="secondary" onClick={() => goPage('Discover')}>Explore all videos</button></div>}</div>}
      </>}
      {!channelDirectory && !directory && page !== 'Suggest' && !(page === 'Shorts' && showFeed) && gridVideos.length > visibleCount &&
        <button className="secondary more-videos" onClick={() => setVisibleCount(visibleCount + 36)}>Show more videos</button>}
      <div id="notice" role="status"/><footer>Watch history and saved videos stay on this device</footer>
    </main>
    <dialog id="player" ref={playerRef} onClose={() => setCurrent(null)}>{current && <>
      <div className="row"><div className="kicker">{current.topic} · {duration(current)}</div><button className="round" aria-label="Close lesson" onClick={() => playerRef.current?.close()}><Icon name="X"/></button></div>
      <Video current={current} autoPlay />
      {currentIndex >= 0 && <div className="sequence"><button disabled={currentIndex === 0} onClick={() => openLesson(sequence[currentIndex - 1])}><Icon name="ChevronLeft"/> Previous</button><span>{currentIndex + 1} of {sequence.length}</span><button disabled={currentIndex === sequence.length - 1} onClick={() => openLesson(sequence[currentIndex + 1])}>Next <Icon name="ChevronRight"/></button></div>}
      <h2>{current.title}</h2><p><button className="creator-link" onClick={() => openChannel(current.channel)}>{current.channel} <Icon name="ChevronRight"/></button></p><div className="row"><div id="saveSlot"><Bookmark lesson={current} big/></div>{!current.local && (current.id === 'nasa' ? <a href="https://svs.gsfc.nasa.gov/13326/" target="_blank" rel="noopener noreferrer">NASA Goddard / Jeremy Schnittman ↗</a> : <a href={`https://www.youtube.com/watch?v=${current.id}`} target="_blank" rel="noopener noreferrer">Open on YouTube <Icon name="ArrowUpRight"/></a>)}</div>
      {current.description && <details className="video-description"><summary>Description from YouTube</summary><p>{current.description}</p></details>}
      {current.goal && <p>{current.goal}</p>}
      {related.length > 0 && <section className="related-videos" aria-label="More in this topic">
        <h3>More in {current.topic}</h3>
        {related.map(video => <button key={video.id} onClick={() => openLesson(video)}>
          <Icon name="Play"/><span>{video.title}<small>{video.channel} · {duration(video)}</small></span>
        </button>)}
      </section>}
    </>}</dialog>
    <dialog id="filters" ref={filterRef}><form onSubmit={e => { e.preventDefault(); setLengthFilter(pendingLength); filterRef.current?.close(); }}><div className="row"><h2>Filters</h2><button type="button" aria-label="Close" onClick={() => filterRef.current?.close()}>✕</button></div><label>Video length<select id="length" value={pendingLength} onChange={e => setPendingLength(e.target.value)}><option value="all">Any length</option><option value="short">Under 10 minutes</option><option value="long">10 minutes or more</option></select></label><div className="row"><button type="button" onClick={() => { setLengthFilter('all'); filterRef.current?.close(); }}>Reset</button><button type="submit" className="primary">Apply filters</button></div></form></dialog>
  </>;
}
