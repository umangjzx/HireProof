import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'HireProof',
    short_name: 'HireProof',
    description: 'Check a job or internship offer before you pay or share documents.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#F4F7FC',
    theme_color: '#F4F7FC',
    categories: ['education', 'security'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
