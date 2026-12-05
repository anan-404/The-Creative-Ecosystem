import Link from 'next/link';
import { modules } from '@/lib/model';

export default function EcosystemMap() {
  // Keep the spine and labels legible at phone width, with one keyboard link per node.
  return <svg className="ecosystem-map" viewBox="0 0 600 350" role="group" aria-label="Ecosystem map">
    <path className="map-line" d="M190 175H275 M275 25V325"/>
    {modules.slice(0, -1).map((module, i) => {
      const y = 25 + i * 50;
      return <g key={module.id}><path className="map-line" d={'M275 ' + y + ' H321'}/>
        <Link href={'/' + module.id} aria-label={module.name} className="map-node"><rect x="321" y={y - 17} width="259" height="34"/>
          <text x="333" y={y + 5}>{String(i + 1).padStart(2, '0')}　{module.name}</text></Link>
      </g>;
    })}
    <Link href="/cortex" aria-label="The Cortex" className="map-node core-node"><rect x="15" y="146" width="175" height="58"/><text x="30" y="182">08　The Cortex</text></Link>
  </svg>;
}
