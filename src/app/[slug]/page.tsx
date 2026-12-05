import { notFound, redirect } from 'next/navigation';
import Workspace from '@/components/Workspace';
import { activeModuleId, modules, workspaceViews, type PageId } from '@/lib/model';

const pages: PageId[] = [...Object.keys(workspaceViews) as (keyof typeof workspaceViews)[], ...modules.map(module => module.id)];

export function generateStaticParams() {
  return pages.map(slug => ({ slug }));
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = pages.find(id => id === slug);
  if (!page) notFound();
  if (page !== 'dashboard' && page !== 'settings' && page !== 'direction-studio') {
    const destination = activeModuleId(page);
    if (destination !== page) redirect('/' + destination);
  }
  return <Workspace key={page} page={page}/>;
}
