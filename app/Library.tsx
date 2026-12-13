'use client'

import { useEffect, useState } from 'react'
import Curio, { type Lesson } from './Curio'

const url = 'https://cdn.jsdelivr.net/gh/saitrogen/curio@main/app/imports.json'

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
    videos.push({ id, title, channel, topic, short, description, imported: true, min: seconds ? seconds / 60 : null })
  }
  return videos
}

type Props = { builtin: Lesson[], snapshot: unknown, icons: Record<string, string> }

export default function Library({ builtin, snapshot, icons }: Props) {
  const [lessons, setLessons] = useState(() => [...builtin, ...importedLessons(snapshot, builtin)])
  useEffect(() => {
    // Only the live site follows the public catalog. Local builds and forks use their own copy.
    if (!['curio-student.pages.dev', 'curio.mathsido.in'].includes(location.hostname)) return
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 8000)
    fetch(url, { cache: 'no-cache', signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
      .then(response => {
        if (!response.ok) throw new Error('Catalog unavailable')
        return response.json()
      })
      .then(data => {
        if (!controller.signal.aborted && JSON.stringify(data) !== JSON.stringify(snapshot)) {
          // A cached feed may predate description support. Preserve snapshot descriptions
          // for videos that still appear in the feed.
          const cachedDescriptions = new Map(importedLessons(snapshot, builtin).map(video => [video.id, video.description]))
          const videos = importedLessons(data, builtin).map(video => ({
            ...video,
            description: video.description ?? cachedDescriptions.get(video.id),
          }))
          setLessons([...builtin, ...videos])
        }
      })
      .catch(() => { /* Keep the prebuilt lessons when the CDN is unreachable. */ })
      .finally(() => clearTimeout(timer))
    return () => { clearTimeout(timer); controller.abort() }
  }, [builtin, snapshot])
  return <Curio lessons={lessons} icons={icons} />
}
