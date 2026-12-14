import Library from './Library'
import type { Lesson } from './Curio'
import catalog from './catalog'
import shorts from './shorts'
import icons from './icons'
import imported from './imports.json'
import courses from '../courses.json'

export default function Home() {
  return <Library builtin={[...catalog as Lesson[], ...shorts]} snapshot={imported} icons={icons} courses={courses.map(course => ({ ...course, id: new URL(course.url).searchParams.get('list')! }))} />
}
