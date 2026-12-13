import type { Metadata } from 'next'
import './style.css'

export const metadata: Metadata = {
  title: 'Curio — Student video library',
  metadataBase: new URL('https://curio.mathsido.in'),
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Curio — Student video library',
    description: 'Explore handpicked videos for curious minds.',
    url: '/',
    images: ['/img/hole.jpg'],
  },
  icons: { icon: '/curio.svg' },
  description: 'Watch handpicked videos on science, practical skills, history and more.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>
}
