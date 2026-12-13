import Curio, { type Lesson } from './Curio'
import catalog from './catalog'
import shorts from './shorts'
import icons from './icons'
import imported from './imports.json'

export default function Home() {
  const videos: Lesson[] = imported.map(({ id, title, channel, topic, seconds, short }) => ({
    id, title, channel, topic, short, imported: true,
    min: seconds && seconds > 0 ? seconds / 60 : null,
  }))
  return <Curio lessons={[...catalog as Lesson[], ...shorts, ...videos]} icons={icons} />
}
