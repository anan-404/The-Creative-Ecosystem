'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Aperture, Archive, Asterisk, Boxes, Compass, FlaskConical, Layers3, LayoutGrid, Network, Orbit, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings2 } from 'lucide-react';
import { activeModules, moduleById, workspaceViews, type ModuleId, type PageId } from '@/lib/model';
import Dialog from './Dialog';

const icons = {
  'brand-xray': Aperture, 'taste-archive': Archive, 'culture-intelligence': Orbit,
  'strategist-os': Layers3, 'command-centre': Compass, worldbuilding: Boxes, laboratory: FlaskConical, cortex: Network,
};
export function ModuleIcon({ id, size = 18 }: { id: ModuleId; size?: number }) {
  const Icon = icons[id];
  return <Icon size={size} strokeWidth={1.5} aria-hidden="true"/>;
}

type Props = {
  page: PageId; collapsed: boolean; busy: boolean; canCapture: boolean; onCollapse: () => void;
  onSearch: () => void; onCapture: () => void;
};

export default function Navigation({ page, collapsed, busy, canCapture, onCollapse, onSearch, onCapture }: Props) {
  const [mobile, setMobile] = useState(false);
  const SidebarIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const sidebarLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  const name = page === 'dashboard' || page === 'settings' || page === 'direction-studio' ? workspaceViews[page] : moduleById(page).name;
  const closeMobile = () => setMobile(false);
  const moduleLink = (id: ModuleId) => {
    const item = moduleById(id);
    return <Link className="nav-link" key={id}
      href={'/' + id} aria-label={item.name} title={item.name} aria-current={page === id ? 'page' : undefined} onClick={closeMobile}>
      <ModuleIcon id={id}/><span className="nav-label">{item.name}</span>
    </Link>;
  };
  const nav = <nav aria-label="Workspace">
    <p className="side-heading">Workspace</p>
    <Link className="nav-link" href="/" aria-label="Overview" title="Overview" aria-current={page === 'dashboard' ? 'page' : undefined} onClick={closeMobile}>
      <LayoutGrid size={17}/><span className="nav-label">Overview</span></Link>
    {activeModules.filter(module => module.id !== 'cortex').map(module => moduleLink(module.id))}
    <p className="side-heading">Shared intelligence</p>{moduleLink('cortex')}
    <p className="side-heading">System</p><Link className="nav-link" href="/settings" aria-label="Settings" title="Settings" aria-current={page === 'settings' ? 'page' : undefined} onClick={closeMobile}>
      <Settings2 size={17}/><span className="nav-label">Settings</span></Link>
  </nav>;
  return <>
    <aside className="sidebar" id="workspace-sidebar" inert={collapsed}>
      <Link className="identity" href="/" aria-label="The Creative Ecosystem overview"><Asterisk size={32}/><strong className="identity-copy">THE CREATIVE<br/>ECOSYSTEM</strong></Link>
      <div className="side-scroll">{nav}</div>
    </aside>
    <header className="topbar">
      <button type="button" className="sidebar-toggle" aria-disabled={busy} onClick={() => { if (!busy) onCollapse(); }} aria-label={sidebarLabel} title={sidebarLabel} aria-controls="workspace-sidebar" aria-expanded={!collapsed}><SidebarIcon size={19} strokeWidth={1.65} aria-hidden="true"/></button>
      <button type="button" className="mobile-menu icon-button" aria-label="Open navigation" aria-haspopup="dialog" aria-expanded={mobile} onClick={() => setMobile(true)}><PanelLeftOpen size={19} strokeWidth={1.65} aria-hidden="true"/></button>
      <div className="breadcrumbs"><span>Ecosystem / </span><strong>{name}</strong></div>
      <div className="top-actions">
        <button className="search-trigger" aria-label="Search the ecosystem" aria-keyshortcuts="Control+k Meta+k" onClick={onSearch}><Search size={17}/><span>Search the ecosystem</span><kbd>⌘ / Ctrl K</kbd></button>
        <button className="capture-button" aria-label="Quick capture" disabled={!canCapture} onClick={onCapture}><Plus size={16}/><b>Quick capture</b></button>
        <Link className="top-settings" aria-label="Workspace settings" href="/settings"><Settings2 size={18}/></Link>
      </div>
    </header>
    {mobile && <Dialog title="Workspace navigation" className="mobile-nav" onClose={closeMobile}>{nav}</Dialog>}
  </>;
}
