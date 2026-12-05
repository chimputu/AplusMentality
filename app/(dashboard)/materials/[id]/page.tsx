import MaterialViewer from '@/components/materials/MaterialViewer';

export const dynamic = 'force-dynamic';

export default async function MaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MaterialViewer key={id} id={id} />;
}