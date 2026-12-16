import { Suspense } from 'react';
import MaterialLibrary from '@/components/materials/MaterialLibrary';

export const dynamic = 'force-dynamic';

export default function MaterialsPage() {
  return (
    <Suspense fallback={null}>
      <MaterialLibrary />
    </Suspense>
  );
}