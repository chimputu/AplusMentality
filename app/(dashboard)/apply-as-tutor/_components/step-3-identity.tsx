'use client';
import type { TutorApplicationFormData } from './tutor-application-wizard';
import { Input } from '@/components/ui/input';

import { ImageUploader } from '@/components/tutor-application/image-uploader';

interface Props {
  formData: TutorApplicationFormData;
  updateField: (field: string, value: unknown) => void;
}

export default function Step3Identity({ formData, updateField }: Props) {
  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-muted-foreground mb-6">
          We need to verify your identity. All documents are encrypted and only visible to administrators.
        </p>

        {/* Profile Photo */}
        <div className="mb-8">
          <h3 className="text-base font-semibold text-foreground mb-2">
            Profile Photo
          </h3>
          <p className="text-xs text-muted-foreground mb-3">
            Upload a clear, professional photo of your face. It stays private for review, and a resized copy will appear on your public tutor profile only if your application is approved.
          </p>
          <ImageUploader
            label="Profile Photo"
            description="Square image (1:1), min 400x400px, max 5 MB. JPG, PNG, or WebP."
            value={formData.profilePhotoUrl}
            publicId={formData.profilePhotoPublicId}
            onChange={(url, publicId) => {
              updateField('profilePhotoUrl', url);
              updateField('profilePhotoPublicId', publicId);
            }}
            documentType="profile-photo"
            aspectRatio="square"
            maxSizeMB={5}
          />
        </div>

        {/* NRC */}
        <div>
          <h3 className="text-base font-semibold text-foreground mb-2">
            National Registration Card (Green Card)
          </h3>
          <p className="text-xs text-muted-foreground mb-4">
            Upload clear photos of both sides of your NRC.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ImageUploader
              label="Front Side"
              description="Accepted: JPG, PNG, WebP · Max 5 MB"
              value={formData.nrcFrontUrl}
              publicId={formData.nrcFrontPublicId}
              onChange={(url, publicId) => {
                updateField('nrcFrontUrl', url);
                updateField('nrcFrontPublicId', publicId);
              }}
              documentType="nrc-front"
              aspectRatio="card"
              maxSizeMB={5}
            />

            <ImageUploader
              label="Back Side"
              description="Accepted: JPG, PNG, WebP · Max 5 MB"
              value={formData.nrcBackUrl}
              publicId={formData.nrcBackPublicId}
              onChange={(url, publicId) => {
                updateField('nrcBackUrl', url);
                updateField('nrcBackPublicId', publicId);
              }}
              documentType="nrc-back"
              aspectRatio="card"
              maxSizeMB={5}
            />
          </div>

          {/* NRC Number */}
          <div className="mt-4">
            <label className="block text-sm font-medium text-foreground mb-1">
              NRC Number <span className="text-muted-foreground">(optional)</span>
            </label>
            <Input className="w-full" type="text" value={formData.nrcNumber || ''} onChange={(e) => updateField('nrcNumber', e.target.value)} placeholder="123456/78/9" />
            <p className="text-xs text-muted-foreground mt-1">
              Format: 123456/78/9
            </p>
          </div>
        </div>

        {/* Privacy Notice */}
        <div className="mt-6 p-4 bg-primary-light border border-primary/30 dark:border-primary/30 rounded-lg">
          <p className="text-sm text-primary dark:text-blue-300">
            🔒 Your identity documents are encrypted and only visible to admins reviewing your application.
          </p>
        </div>
      </div>
    </div>
  );
}
