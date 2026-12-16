// components/SlideViewerButton.tsx
'use client';
import { Button } from '@/components/ui/button';

import { useState } from 'react';
import { Eye } from 'lucide-react';
import FileViewer from "./FileViewer";
import { getInlineUrl } from '@/lib/cloudinary-url';

interface SlideViewerButtonProps {
  fileUrl: string;
  title: string;
  fileType?: string | null;
}

export default function SlideViewerButton({
  fileUrl,
  title,
  fileType,
}: SlideViewerButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="default" size="lg" className="sm:px-4 sm:py-2 w-full sm:w-auto" onClick={() => setOpen(true)}>
        <Eye className="w-4 h-4" />
        View in App
      </Button>
      <FileViewer
        isOpen={open}
        onClose={() => setOpen(false)}
        fileUrl={getInlineUrl(fileUrl)}
        title={title}
        fileType={fileType}
        downloadUrl={fileUrl}
      />
    </>
  );
}