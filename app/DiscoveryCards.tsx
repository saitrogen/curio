'use client';

import './discovery.css';

export type DiscoveryPlaylist = {
  id: string; title: string; institution?: string; topic: string;
  description?: string; url?: string; videoIds: string[];
};
export type DiscoveryChannel = {
  key: string; name: string; description: string; topics: string[];
  count: number; image: string; kind: string;
};

function Arrow() {
  return <svg className="discovery-arrow" aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
function Play() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor"><path d="M6 3.8v12.4L16 10 6 3.8Z"/></svg>;
}

export function PlaylistCards({ playlists, imageFor, onOpen }: {
  playlists: DiscoveryPlaylist[]; imageFor: (playlist: DiscoveryPlaylist) => string | undefined; onOpen: (id: string) => void;
}) {
  if (!playlists.length) return <p className="discovery-empty">No playlists found.</p>;
  return <div className="discovery-playlists">{playlists.map(playlist => {
    const image = imageFor(playlist);
    const count = playlist.videoIds.length;
    return <button type="button" key={playlist.id} className="discovery-playlist" onClick={() => onOpen(playlist.id)}>
      <div className="discovery-playlist-art">
        {image && <img src={image} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }}/>}<span className="discovery-art-shade"/>
        <span className="discovery-play-circle"><Play/></span>
        <span className="discovery-count">{count} {count === 1 ? 'video' : 'videos'}</span>
      </div>
      <div className="discovery-playlist-body">
        <span className="discovery-eyebrow">{playlist.topic}{playlist.institution && <> <span>·</span> {playlist.institution}</>}</span>
        <strong>{playlist.title}</strong>
        {playlist.description && <span className="discovery-description">{playlist.description}</span>}
        <span className="discovery-link">Explore collection <Arrow/></span>
      </div>
    </button>;
  })}</div>;
}

export function ChannelCards({ channels, onOpen, mode }: {
  channels: DiscoveryChannel[]; onOpen: (key: string) => void; mode: 'grid' | 'list';
}) {
  if (!channels.length) return null;
  return <div className={`discovery-channels discovery-channels--${mode}`}>{channels.map(channel => <button type="button" className="discovery-channel" key={channel.key} onClick={() => onOpen(channel.key)}>
    <span className="discovery-channel-image"><img src={channel.image} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }}/><span aria-hidden="true">{channel.name.slice(0, 1).toUpperCase()}</span></span>
    <span className="discovery-channel-content">
      <span className="discovery-channel-top"><span className="discovery-channel-kind">{channel.kind}</span><span className="discovery-channel-count">{channel.count} {channel.count === 1 ? 'video' : 'videos'}</span></span>
      <strong>{channel.name}</strong>
      {channel.description && <span className="discovery-channel-description">{channel.description}</span>}
      {channel.topics.length > 0 && <span className="discovery-channel-topics">{channel.topics.slice(0, 3).map(topic => <span key={topic}>{topic}</span>)}</span>}
    </span>
    <span className="discovery-channel-arrow"><Arrow/></span>
  </button>)}</div>;
}

const paths = [
  { id: 'shorts', title: 'Watch a quick clip', description: 'Something interesting in three minutes or less.' },
  { id: 'projects', title: 'Try coding', description: 'Start with blocks, loops, and simple projects.' },
  { id: 'courses', title: 'Follow a course', description: 'Watch a complete series, one video at a time.' },
  { id: 'channels', title: 'Find a channel', description: 'Meet the people behind the videos.' },
];

export function DiscoveryPaths({ onPick }: { onPick: (id: string) => void }) {
  return <section className="discovery-start">
    <h1>What do you want to learn today?</h1>
    <div className="discovery-paths">
      {paths.map(path => <button type="button" key={path.id} onClick={() => onPick(path.id)}>
        <span><strong>{path.title}</strong><small>{path.description}</small></span><Arrow/>
      </button>)}
    </div>
  </section>;
}
