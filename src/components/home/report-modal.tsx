'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';
import {
  Camera,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  deleteItemImage,
  uploadItemImage,
  validateItemImageFile,
} from '@/lib/storage';
import type { Database, DbCategory } from '@/types/database';

type CategoryOption = Pick<DbCategory, 'id' | 'name'>;
type ItemInsertPayload = Database['public']['Tables']['items']['Insert'];
type SubmitStage = 'idle' | 'uploading' | 'reporting';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultType?: 'found' | 'lost';
  onItemCreated?: () => void;
}

interface ModalFieldErrors {
  title?: string;
  categoryId?: string;
  location?: string;
  dateLostFound?: string;
  description?: string;
  imageFile?: string;
}

function getTodayDateString(): string {
  return new Date().toLocaleDateString('en-CA');
}

export function ReportModal({
  isOpen,
  onClose,
  defaultType = 'found',
  onItemCreated,
}: ReportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Auth & categories loading state
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  // Form fields
  const [reportType, setReportType] = useState<'found' | 'lost'>(defaultType);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [location, setLocation] = useState('');
  const [dateLostFound, setDateLostFound] = useState(getTodayDateString);
  const [description, setDescription] = useState('');

  // Image upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Validation & submission state
  const [fieldErrors, setFieldErrors] = useState<ModalFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitStage, setSubmitStage] = useState<SubmitStage>('idle');
  const [submitted, setSubmitted] = useState(false);

  const isSubmitting = submitStage !== 'idle';

  // Revoke object URL on unmount or replacement
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Load auth session & real categories whenever the modal opens
  useEffect(() => {
    if (!isOpen) return;

    let isCancelled = false;

    async function loadModalData() {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (isCancelled) return;

      if (authError || !user) {
        setIsAuthenticated(false);
        setIsCheckingSession(false);
        setIsLoadingCategories(false);
        return;
      }

      setIsAuthenticated(true);
      setIsCheckingSession(false);

      const { data: categoryRows, error: catError } = await supabase
        .from('categories')
        .select('id, name')
        .order('name', { ascending: true });

      if (isCancelled) return;

      if (catError) {
        setCategoriesError('Unable to load categories right now. Please try again.');
        setCategories([]);
      } else {
        setCategoriesError(null);
        setCategories((categoryRows ?? []) as CategoryOption[]);
      }
      setIsLoadingCategories(false);
    }

    loadModalData();

    return () => {
      isCancelled = true;
    };
  }, [isOpen]);

  const clearFieldError = (field: keyof ModalFieldErrors) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitError) {
      setSubmitError(null);
    }
  };

  const resetFormState = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setReportType(defaultType);
    setTitle('');
    setCategoryId('');
    setLocation('');
    setDateLostFound(getTodayDateString());
    setDescription('');
    setSelectedFile(null);
    setPreviewUrl(null);
    setIsDragging(false);
    setFieldErrors({});
    setSubmitError(null);
    setSubmitStage('idle');
    setSubmitted(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    resetFormState();
    onClose();
  };

  const applySelectedFile = (file: File | undefined) => {
    if (!file) return;

    const validationError = validateItemImageFile(file);
    if (validationError) {
      setFieldErrors((prev) => ({ ...prev, imageFile: validationError }));
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    clearFieldError('imageFile');
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    applySelectedFile(e.target.files?.[0]);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isSubmitting) return;
    applySelectedFile(e.dataTransfer.files?.[0]);
  };

  const handleRemoveImage = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    clearFieldError('imageFile');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const validateForm = (): boolean => {
    const errors: ModalFieldErrors = {};

    if (!title.trim()) {
      errors.title = 'Please enter an item title.';
    }
    if (!categoryId.trim()) {
      errors.categoryId = 'Please select a category.';
    }
    if (!location.trim()) {
      errors.location = 'Please enter the campus location.';
    }
    if (!dateLostFound.trim()) {
      errors.dateLostFound = 'Please select the date.';
    }
    if (!description.trim()) {
      errors.description = 'Please enter a description.';
    }
    if (selectedFile) {
      const fileError = validateItemImageFile(selectedFile);
      if (fileError) {
        errors.imageFile = fileError;
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setSubmitError(null);

    if (!validateForm()) {
      return;
    }

    setSubmitStage(selectedFile ? 'uploading' : 'reporting');

    try {
      const supabase = createClient();

      // 1. Verify authenticated user right before upload/insert
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setIsAuthenticated(false);
        setSubmitStage('idle');
        setSubmitError('Please log in to submit a report.');
        return;
      }

      // 2. Upload optional photo to `item-images` Storage bucket
      let uploadedImageUrl: string | null = null;
      let uploadedStoragePath: string | null = null;

      if (selectedFile) {
        setSubmitStage('uploading');
        const uploadResult = await uploadItemImage(supabase, user.id, selectedFile);

        if (uploadResult.error || !uploadResult.publicUrl) {
          setSubmitError(
            uploadResult.error || 'Could not upload item photo. Please try again.'
          );
          setSubmitStage('idle');
          return;
        }

        uploadedImageUrl = uploadResult.publicUrl;
        uploadedStoragePath = uploadResult.storagePath;
      }

      // 3. Insert item into public.items
      setSubmitStage('reporting');

      const payload: ItemInsertPayload = {
        user_id: user.id,
        category_id: categoryId,
        title: title.trim(),
        description: description.trim(),
        status: reportType,
        location: location.trim(),
        date_lost_found: dateLostFound,
        image_url: uploadedImageUrl,
      };

      const { error: insertError } = await supabase.from('items').insert(payload);

      if (insertError) {
        if (uploadedStoragePath) {
          await deleteItemImage(supabase, uploadedStoragePath);
        }
        setSubmitError(
          insertError.message || 'Could not submit your report. Please try again.'
        );
        setSubmitStage('idle');
        return;
      }

      setSubmitStage('idle');
      setSubmitted(true);
      onItemCreated?.();
    } catch {
      setSubmitError('A network error occurred while submitting. Please try again.');
      setSubmitStage('idle');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={reportType === 'found' ? 'Report a Found Item' : 'Report a Lost Item'}
    >
      {isCheckingSession ? (
        <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-xs text-zinc-500 dark:text-zinc-400">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600 dark:text-emerald-400" />
          <span>Checking session...</span>
        </div>
      ) : !isAuthenticated ? (
        <div className="py-6 text-center space-y-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            Please log in with your campus account to report a lost or found item.
          </p>
          <div className="flex items-center justify-center gap-2.5">
            <Button variant="ghost" size="sm" type="button" onClick={handleClose}>
              Cancel
            </Button>
            <Link href="/login" onClick={handleClose}>
              <Button variant="primary" size="sm" type="button">
                Log in
              </Button>
            </Link>
          </div>
        </div>
      ) : submitted ? (
        <div className="py-8 text-center space-y-4 animate-in fade-in zoom-in-95">
          <div className="mx-auto w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h4 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Item reported successfully.
            </h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
              Your report has been saved and is now visible in Recently Reported.
            </p>
          </div>
          <div className="pt-1 flex items-center justify-center gap-2.5">
            <Button variant="outline" size="sm" type="button" onClick={resetFormState}>
              Report another item
            </Button>
            <Button variant="primary" size="sm" type="button" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          {/* Submission or Category Error */}
          {(submitError || categoriesError) && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-500/10 dark:bg-rose-500/15 border border-rose-500/20 text-xs font-medium text-rose-700 dark:text-rose-400 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{submitError || categoriesError}</span>
            </div>
          )}

          {!isLoadingCategories && !categoriesError && categories.length === 0 && (
            <div
              role="status"
              className="p-3 rounded-xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/25 text-xs font-medium text-amber-800 dark:text-amber-300 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>No categories are available yet.</span>
            </div>
          )}

          {/* Segmented Switch */}
          <div className="grid grid-cols-2 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl">
            <button
              type="button"
              onClick={() => setReportType('found')}
              className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                reportType === 'found'
                  ? 'bg-white dark:bg-zinc-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              I Found Something
            </button>
            <button
              type="button"
              onClick={() => setReportType('lost')}
              className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                reportType === 'lost'
                  ? 'bg-white dark:bg-zinc-900 text-amber-600 dark:text-amber-400 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              I Lost Something
            </button>
          </div>

          {/* Item Title */}
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Item Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                clearFieldError('title');
              }}
              placeholder="e.g. Black Leather Wallet, iPhone 13, Casio Watch"
              className="w-full text-xs sm:text-sm bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700/80 rounded-xl px-3.5 py-2.5 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.title}
              </p>
            )}
          </div>

          {/* Category & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  clearFieldError('categoryId');
                }}
                disabled={isLoadingCategories || categories.length === 0}
                className="w-full text-xs sm:text-sm bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700/80 rounded-xl px-3 py-2.5 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
              >
                <option value="">
                  {isLoadingCategories
                    ? 'Loading categories...'
                    : categories.length === 0
                      ? 'No categories available'
                      : 'Select category'}
                </option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {fieldErrors.categoryId && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.categoryId}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                Date {reportType === 'found' ? 'Found' : 'Lost'} <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={dateLostFound}
                onChange={(e) => {
                  setDateLostFound(e.target.value);
                  clearFieldError('dateLostFound');
                }}
                className="w-full text-xs sm:text-sm bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700/80 rounded-xl px-3 py-2.5 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              {fieldErrors.dateLostFound && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.dateLostFound}
                </p>
              )}
            </div>
          </div>

          {/* Campus Location */}
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Campus Location <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                clearFieldError('location');
              }}
              placeholder="e.g. Central Library, 2nd Floor"
              className="w-full text-xs sm:text-sm bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700/80 rounded-xl px-3.5 py-2.5 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {fieldErrors.location && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.location}
              </p>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
              Description &amp; Identifying Marks <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                clearFieldError('description');
              }}
              placeholder="Provide distinctive features (color, brand, scratches, stickers, contents)..."
              className="w-full text-xs sm:text-sm bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700/80 rounded-xl p-3 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.description}
              </p>
            )}
          </div>

          {/* Real Item Photo Upload (Optional) */}
          <div>
            <label
              htmlFor="modalItemPhoto"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
            >
              Item Photo <span className="text-zinc-400 font-normal">(Optional)</span>
            </label>

            <input
              ref={fileInputRef}
              id="modalItemPhoto"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="sr-only"
            />

            {previewUrl && selectedFile ? (
              <div className="border border-zinc-200 dark:border-zinc-700 rounded-xl p-2.5 bg-zinc-50/70 dark:bg-zinc-800/40 space-y-2.5">
                <div className="relative aspect-[16/10] w-full rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Selected item preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-600 dark:text-zinc-400 truncate">
                    {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isSubmitting}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Change</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      disabled={isSubmitting}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-200/80 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                onClick={() => !isSubmitting && fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isSubmitting) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isSubmitting) setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`border border-dashed rounded-xl p-4 text-center transition-colors cursor-pointer ${
                  isDragging
                    ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/20'
                    : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/30 hover:border-emerald-500/70'
                }`}
              >
                <Camera className="w-5 h-5 mx-auto text-zinc-400 mb-1" />
                <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  Click or drag photo here
                </span>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  JPG, PNG, or WEBP up to 5 MB
                </p>
              </div>
            )}

            {fieldErrors.imageFile && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.imageFile}
              </p>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="submit"
              disabled={isSubmitting || isLoadingCategories || categories.length === 0}
            >
              {submitStage === 'uploading' ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Uploading image...</span>
                </span>
              ) : submitStage === 'reporting' ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Reporting item...</span>
                </span>
              ) : (
                'Submit Report'
              )}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
