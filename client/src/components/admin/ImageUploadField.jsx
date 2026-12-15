import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';
import {
  deleteAdminUploadedImage,
  uploadAdminImageFile,
} from '../../services/adminService';
import Badge from '../common/Badge';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export default function ImageUploadField({
  id = 'img-upload',
  label = 'Image',
  target = 'gallery',
  imageUrl = '',
  publicId = null,
  required = false,
  helperText = '',
  onChange,
}) {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [sessionPublicId, setSessionPublicId] = useState(null);

  const handleFileSelection = async (event) => {
    const file = event.target.files?.[0];
    // Reset input so selecting the same file again re-triggers change
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (!file) return;

    setUploadError('');
    setUploadSuccess('');

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setUploadError(
        'Unsupported image format. Please choose a JPEG, PNG, or WebP image.'
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      setUploadError(
        `Selected image is ${sizeMb} MB. Maximum allowed upload size is 5 MB.`
      );
      return;
    }

    setUploading(true);
    setProgress(5);

    try {
      const previousUnsavedPublicId = sessionPublicId;
      const asset = await uploadAdminImageFile(file, target, (pct) => {
        setProgress(Math.max(10, pct));
      });

      const uploadedUrl = asset?.secureUrl || asset?.imageUrl;
      if (!uploadedUrl) {
        throw new Error('Upload succeeded without returning an image URL.');
      }

      if (
        previousUnsavedPublicId &&
        previousUnsavedPublicId !== asset.publicId
      ) {
        deleteAdminUploadedImage(previousUnsavedPublicId).catch(() => {});
      }

      setSessionPublicId(asset.publicId || null);
      setProgress(100);
      setUploadSuccess('Image uploaded to Cloudinary.');
      onChange?.({
        imageUrl: uploadedUrl,
        publicId: asset.publicId || null,
      });
    } catch (err) {
      if (err?.code === 'CLOUDINARY_NOT_CONFIGURED') {
        setUploadError(
          'Cloudinary credentials are not yet configured in server/.env (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET). You may enter a direct image URL below until configured.'
        );
      } else {
        setUploadError(
          err?.message || 'Image upload failed. Please try again.'
        );
      }
    } finally {
      setUploading(false);
    }
  };

  const handleManualUrlChange = (e) => {
    const nextUrl = e.target.value;
    setUploadError('');
    setUploadSuccess('');
    onChange?.({
      imageUrl: nextUrl,
      publicId: nextUrl.trim() === imageUrl.trim() ? publicId : null,
    });
  };

  const handleClearImage = async () => {
    setUploadError('');
    setUploadSuccess('');
    if (sessionPublicId && sessionPublicId === publicId) {
      deleteAdminUploadedImage(sessionPublicId).catch(() => {});
      setSessionPublicId(null);
    }
    onChange?.({
      imageUrl: '',
      publicId: null,
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={`${id}-url`}
          className="font-label text-label-lg text-light-on-surface"
        >
          {label}
          {required ? <span className="text-status-booked"> *</span> : null}
        </label>
        {publicId ? (
          <Badge variant="available">Cloudinary Hosted</Badge>
        ) : imageUrl?.trim() ? (
          <Badge variant="gold">Direct URL</Badge>
        ) : null}
      </div>

      {/* Upload Dropzone Trigger */}
      <div className="p-4 rounded-lg border border-dashed border-champagne-gold bg-light-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-md bg-light-secondary-container flex items-center justify-center shrink-0">
            <CloudUpload
              className="w-5 h-5 text-light-on-secondary-container"
              aria-hidden="true"
            />
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-md text-light-on-surface">
              Upload JPEG, PNG, or WebP (Max 5 MB)
            </span>
            <span className="font-body text-label-sm text-light-on-surface-variant">
              {helperText ||
                `Securely verified and stored in Cloudinary (virat-palace/${target}).`}
            </span>
          </div>
        </div>

        <div className="shrink-0">
          <input
            ref={fileInputRef}
            id={`${id}-file`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={uploading}
            onChange={handleFileSelection}
            className="sr-only"
          />
          <label
            htmlFor={`${id}-file`}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-md font-label text-label-md transition-colors ${
              uploading
                ? 'bg-light-surface-container-high text-light-on-surface-variant cursor-not-allowed'
                : 'bg-royal-navy text-pure-white hover:bg-royal-navy/90 cursor-pointer'
            }`}
          >
            <CloudUpload className="w-4 h-4 text-champagne-gold" aria-hidden="true" />
            <span>{uploading ? `Uploading (${progress}%)` : 'Choose Image'}</span>
          </label>
        </div>
      </div>

      {/* Upload Progress Bar */}
      {uploading ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between font-mono text-label-sm text-light-on-surface-variant">
            <span>Uploading &amp; verifying image signature...</span>
            <span>{progress}%</span>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-label="Image upload progress"
            className="w-full h-2.5 rounded-full bg-light-surface-container-high overflow-hidden"
          >
            <div
              className="h-full bg-champagne-gold transition-all duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      ) : null}

      {uploadError ? (
        <div
          role="alert"
          className="p-3 rounded-lg bg-status-booked/10 border border-status-booked/30 text-status-booked flex items-start gap-2.5 font-body text-label-md"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{uploadError}</span>
        </div>
      ) : null}

      {uploadSuccess ? (
        <div
          role="status"
          className="p-3 rounded-lg bg-status-available/10 border border-status-available/30 text-status-available flex items-center gap-2.5 font-body text-label-md"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{uploadSuccess}</span>
        </div>
      ) : null}

      {/* Direct URL Fallback Input */}
      <div className="flex flex-col gap-1">
        <span className="font-label text-label-sm text-light-on-surface-variant">
          Image URL (Populated automatically after upload, or paste an existing URL)
        </span>
        <input
          id={`${id}-url`}
          type="text"
          required={required}
          disabled={uploading}
          value={imageUrl}
          onChange={handleManualUrlChange}
          placeholder="https://res.cloudinary.com/... or /assets/images/..."
          className="w-full min-h-[44px] px-3.5 py-2 rounded-md border border-light-outline-variant bg-light-surface font-body text-body-md text-light-on-surface focus:outline-none focus:border-royal-navy"
        />
      </div>

      {/* Live Preview & Remove Action */}
      {imageUrl?.trim() ? (
        <div className="p-3 rounded-lg border border-light-outline-variant bg-light-surface flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-16 h-12 rounded-md bg-light-surface-container-high overflow-hidden shrink-0 border border-light-outline-variant flex items-center justify-center">
              <img
                src={imageUrl}
                alt="Selected preview"
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <ImageIcon
                className="w-4 h-4 text-light-on-surface-variant"
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0">
              <p className="font-label text-label-md text-light-on-surface truncate">
                {publicId ? publicId : imageUrl}
              </p>
              <p className="font-body text-label-sm text-light-on-surface-variant">
                {publicId
                  ? 'Cloudinary asset linked — old asset cleans up automatically if replaced'
                  : 'External or local asset URL'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={uploading}
            onClick={handleClearImage}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-md text-status-booked hover:bg-status-booked/10 font-label text-label-md shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Remove</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
