'use client'

import { useEffect, useState } from 'react'
import Curio, { type Lesson, type Playlist } from './Curio'

const url = 'https://cdn.jsdelivr.net/gh/saitrogen/curio@main/app/imports.json'
const sourceUrl = 'https://raw.githubusercontent.com/saitrogen/curio/main/app/imports.json'

export function importedLessons(rows: unknown, builtin: Lesson[]): Lesson[] {
  if (!Array.isArray(rows)) throw new Error('Expected a playlist array')
  const seen = new Set(builtin.map(l => l.id))
  const videos: Lesson[] = []
  for (const row of rows) {
    if (!row || typeof row.id !== 'string' || !/^[a-zA-Z0-9_-]{11}$/.test(row.id) ||
        typeof row.title !== 'string' || typeof row.channel !== 'string' ||
        typeof row.topic !== 'string' || typeof row.short !== 'boolean' ||
        !(row.seconds === null || (Number.isSafeInteger(row.seconds) && row.seconds >= 0))) {
      throw new Error('Invalid playlist metadata')
    }
    const { id, title, channel, seconds, topic, short } = row
    if (seen.has(id)) continue
    seen.add(id)
    const description = typeof row.description === 'string' ? row.description.slice(0, 600) : undefined
    const channelId = typeof row.channel_id === 'string' && /^UC[a-zA-Z0-9_-]{22}$/.test(row.channel_id) ? row.channel_id : undefined
    const collections = row.playlists && typeof row.playlists === 'object'
      ? Object.fromEntries(Object.entries(row.playlists).filter(([key, position]) =>
          /^[A-Za-z0-9_-]{10,80}$/.test(key) && Number.isSafeInteger(position) && Number(position) >= 0))
      : undefined
    videos.push({ id, title, channel, topic, short, description, channelId, collections: collections as Record<string, number> | undefined, imported: true, min: seconds ? seconds / 60 : null })
  }
  return videos
}

type Props = { builtin: Lesson[], snapshot: unknown, icons: Record<string, string>, courses: Omit<Playlist, "videoIds">[] }

export default function Library({ builtin, snapshot, icons, courses }: Props) {
  const [lessons, setLessons] = useState(() => [...builtin, ...importedLessons(snapshot, builtin)])
  useEffect(() => {
    // Only the live site follows the public catalog. Local builds and forks use their own copy.
    if (!['curio-student.pages.dev', 'curio.mathsido.in'].includes(location.hostname)) return
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 8000)
    const read = async (endpoint: string) => {
      const response = await fetch(endpoint, {
        cache: 'no-cache', signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
      })
      if (!response.ok) throw new Error('Catalog unavailable')
      return importedLessons(await response.json(), builtin)
    }
    const bundled = importedLessons(snapshot, builtin)
    read(url)
      .then(async videos => {
        const ids = new Set(videos.map(video => video.id))
        // If the edge is behind the deployed snapshot, check the source before dropping entries.
        if (bundled.some(video => !ids.has(video.id))) return read(sourceUrl)
        return videos
      })
      .then(videos => {
        if (controller.signal.aborted) return
        const bundledById = new Map(bundled.map(video => [video.id, video]))
        setLessons([...builtin, ...videos.map(video => ({
          ...video,
          description: video.description ?? bundledById.get(video.id)?.description,
          channelId: video.channelId ?? bundledById.get(video.id)?.channelId,
        }))])
      })
      .catch(() => { /* Keep the prebuilt lessons when the CDN is unreachable. */ })
      .finally(() => clearTimeout(timer))
    return () => { clearTimeout(timer); controller.abort() }
  }, [builtin, snapshot])
  const playlists: Playlist[] = courses.map(course => ({
    ...course,
    videoIds: lessons.flatMap(video => {
      const position = video.collections?.[course.id]
      return position === undefined ? [] : [{ id: video.id, position }]
    }).sort((a, b) => a.position - b.position).map(video => video.id),
  })).filter(course => course.videoIds.length > 0)
  const collections = [
    { id: 'coding-grade-5', title: 'Coding for Grade 5', topic: 'Beginner coding', topics: ['Beginner coding'],
      description: 'Make a sprite move. Then practice loops, if statements, and debugging with Code.org.' },
    { id: 'build', title: 'Build and experiment', topic: 'Hands-on', topics: ['Build & experiment'],
      description: 'See how small design changes affect paper airplanes, balloon cars, and other projects.' },
    { id: 'life', title: 'Useful things to know', topic: 'Everyday skills', topics: ['Life skills', 'Digital skills'],
      description: 'Practical ideas for daily life, from tying a stronger shoelace knot to recognizing phishing.' },
    { id: 'iimb', title: 'IIM Bangalore course previews', topic: 'Business', topics: ['Business course previews'] },
    { id: 'space', title: 'Beyond Earth', topic: 'Space', topics: ['Space'] },
  ]
  for (const group of collections) {
    const videoIds = lessons.filter(video => group.topics.includes(video.topic)).map(video => video.id)
    if (videoIds.length) playlists.push({ id: group.id, title: group.title, topic: group.topic, description: group.description, videoIds })
  }
  return <Curio lessons={lessons} icons={icons} playlists={playlists} />
}
