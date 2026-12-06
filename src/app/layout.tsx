import type { Metadata } from 'next';
import './globals.css';
import '../components/direction-surfaces.css';
import './workbench.css';

export const metadata: Metadata = {
  title: 'The Creative Ecosystem',
  description: 'An infrastructure for thought, culture and experimentation.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
