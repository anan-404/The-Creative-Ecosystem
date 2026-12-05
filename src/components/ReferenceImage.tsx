'use client';

import { useState } from 'react';
import { ImageOff } from 'lucide-react';
import { isWebUrl } from '@/lib/model';
import { isLocalReferenceImage } from '@/lib/reference-image';

export default function ReferenceImage({ src, title }: { src?: string; title: string }) {
  const [failed, setFailed] = useState('');
  if (!src || (!isLocalReferenceImage(src) && !isWebUrl(src)) || failed === src) return <div className="image-fallback"><ImageOff size={22} aria-hidden="true"/><span>{src ? 'Image unavailable' : 'No image attached'}</span></div>;
  // Load the optional, user-supplied image directly without forwarding its URL to a server.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="reference-image" src={src} alt={title} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(src)}/>;
}
