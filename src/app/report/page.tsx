'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, ArrowRight, Loader2, Upload, X, RefreshCw } from 'lucide-react';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';
import {
  deleteItemImage,
  uploadItemImage,
  validateItemImageFile,
} from '@/lib/storage';
import type { Database, DbCategory } from '@/types/database';

type CategoryOption = Pick<DbCategory, 'id' | 'name'>;
type ReportTypeOption = 'lost' | 'found' | '';
type ItemInsertPayload = Database['public']['Tables']['items']['Insert'];
type SubmitStage = 'idle' | 'uploading' | 'reporting';

interface FieldErrors {
  reportType?: string;
  title?: string;
  categoryId?: string;
  description?: string;
  location?: string;
  dateLostFound?: string;
  imageFile?: string;
}

export default function ReportItemPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Auth & initial loading state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  // Form fields
  const [reportType, setReportType] = useState<ReportTypeOption>('');
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [dateLostFound, setDateLostFound] = useState('');

  // Optional Image upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Validation & submission state
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitStage, setSubmitStage] = useState<SubmitStage>('idle');
  const [isSuccess, setIsSuccess] = useState(false);

  const isSubmitting = submitStage !== 'idle';

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    let isMounted = true;

    async function initPage() {
      const supabase = createClient();

      // 1. Verify authenticated user
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (!isMounted) return;

      if (authError || !user) {
        router.replace('/login');
        return;
      }

      setIsCheckingAuth(false);

      // 2. Load real categories from public.categories
      const { data: categoryRows, error: catError } = await supabase
        .from('categories')
        .select('id, name')
        .order('name', { ascending: true });

      if (!isMounted) return;

      if (catError) {
        setCategoriesError('Unable to load item categories right now. Please refresh and try again.');
        setCategories([]);
      } else {
        setCategories((categoryRows ?? []) as CategoryOption[]);
        setCategoriesError(null);
      }

      setIsLoadingCategories(false);
    }

    initPage();

    return () => {
      isMounted = false;
    };
  }, [router]);

  const clearFieldError = (field: keyof FieldErrors) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (submitError) {
      setSubmitError(null);
    }
  };

  const validateForm = (): boolean => {
    const errors: FieldErrors = {};

    if (reportType !== 'lost' && reportType !== 'found') {
      errors.reportType = 'Please select whether the item was lost or found.';
    }

    if (!title.trim()) {
      errors.title = 'Please enter an item title.';
    }

    if (!categoryId.trim()) {
      errors.categoryId = 'Please select a category.';
    }

    if (!description.trim()) {
      errors.description = 'Please provide a description of the item.';
    }

    if (!location.trim()) {
      errors.location = 'Please enter where the item was lost or found.';
    }

    if (!dateLostFound.trim()) {
      errors.dateLostFound = 'Please select the date.';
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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateItemImageFile(file);
    if (validationError) {
      setFieldErrors((prev) => ({ ...prev, imageFile: validationError }));
      e.target.value = '';
      return;
    }

    clearFieldError('imageFile');
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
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

      // 1. Always verify authenticated user right before uploading/submitting
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setSubmitStage('idle');
        router.replace('/login');
        return;
      }

      // 2. Upload optional item image to Supabase Storage bucket `item-images`
      let uploadedImageUrl: string | null = null;
      let uploadedStoragePath: string | null = null;

      if (selectedFile) {
        setSubmitStage('uploading');
        const uploadResult = await uploadItemImage(supabase, user.id, selectedFile);

        if (uploadResult.error || !uploadResult.publicUrl) {
          setSubmitError(
            'Could not upload your image. Please try another file or submit without an image.'
          );
          setSubmitStage('idle');
          return;
        }

        uploadedImageUrl = uploadResult.publicUrl;
        uploadedStoragePath = uploadResult.storagePath;
      }

      // 3. Insert item record into public.items
      setSubmitStage('reporting');

      const payload: ItemInsertPayload = {
        user_id: user.id,
        category_id: categoryId,
        title: title.trim(),
        description: description.trim(),
        status: reportType as 'lost' | 'found',
        location: location.trim(),
        date_lost_found: dateLostFound,
        image_url: uploadedImageUrl,
      };

      const { error: insertError } = await supabase
        .from('items')
        .insert(payload);

      if (insertError) {
        console.error('Error inserting reported item:', insertError.code, insertError.message);
        // Clean up newly uploaded image so orphaned files aren't left in Storage
        if (uploadedStoragePath) {
          await deleteItemImage(supabase, uploadedStoragePath);
        }
        setSubmitError(
          'Could not submit your item report right now. Please check your details and try again.'
        );
        setSubmitStage('idle');
        return;
      }

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setSelectedFile(null);
      setPreviewUrl(null);
      setSubmitStage('idle');
      setIsSuccess(true);
    } catch (err) {
      console.error('Unexpected error submitting report:', err);
      setSubmitError('A network error occurred while submitting. Please try again.');
      setSubmitStage('idle');
    }
  };

  const handleResetForAnother = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setReportType('');
    setTitle('');
    setCategoryId('');
    setDescription('');
    setLocation('');
    setDateLostFound('');
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setFieldErrors({});
    setSubmitError(null);
    setSubmitStage('idle');
    setIsSuccess(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9f6] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-50 selection:bg-emerald-500/20">
      <Navbar />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-12 sm:py-16">
        {isCheckingAuth ? (
          <div className="py-24 flex flex-col items-center justify-center text-sm text-zinc-500 dark:text-zinc-400 gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600 dark:text-emerald-400" />
            <span>Verifying your session...</span>
          </div>
        ) : isSuccess ? (
          <div className="border border-zinc-200/80 dark:border-zinc-800 rounded-2xl bg-white/80 dark:bg-zinc-900/50 p-8 sm:p-10 text-center space-y-5">
            <div className="w-11 h-11 mx-auto rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                Item reported successfully.
              </h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
                Your report is now saved on KHUJEY so campus members can help reconnect it.
              </p>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link href="/my-activity" className="w-full sm:w-auto">
                <Button
                  variant="primary"
                  size="md"
                  icon={<ArrowRight className="w-4 h-4" />}
                  iconPosition="right"
                  className="w-full sm:w-auto"
                >
                  View my reports
                </Button>
              </Link>

              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={handleResetForAnother}
                className="w-full sm:w-auto"
              >
                Report another item
              </Button>
            </div>
          </div>
        ) : (
          <div>
            {/* Editorial Page Header */}
            <div className="mb-8 sm:mb-10">
              <p className="text-xs font-semibold tracking-widest uppercase text-emerald-700 dark:text-emerald-400 mb-2">
                Report an Item
              </p>
              <h1 className="text-3xl sm:text-4xl font-normal tracking-tight text-zinc-900 dark:text-zinc-50">
                Submit a lost or found report
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Share clear details so the owner or finder on campus can identify and claim the item safely.
              </p>
            </div>

            {/* Submission Error */}
            {submitError && (
              <div
                role="alert"
                aria-live="polite"
                className="mb-6 p-3.5 rounded-xl bg-rose-500/10 dark:bg-rose-500/15 border border-rose-500/20 text-xs sm:text-sm font-medium text-rose-700 dark:text-rose-400 flex items-center gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{submitError}</span>
              </div>
            )}

            {/* Categories Load Error / Empty State */}
            {categoriesError && (
              <div
                role="alert"
                className="mb-6 p-3.5 rounded-xl bg-rose-500/10 dark:bg-rose-500/15 border border-rose-500/20 text-xs sm:text-sm font-medium text-rose-700 dark:text-rose-400 flex items-center gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{categoriesError}</span>
              </div>
            )}

            {!isLoadingCategories && !categoriesError && categories.length === 0 && (
              <div
                role="status"
                className="mb-6 p-3.5 rounded-xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/25 text-xs sm:text-sm font-medium text-amber-800 dark:text-amber-300 flex items-center gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>No categories are available yet.</span>
              </div>
            )}

            <form
              noValidate
              onSubmit={handleSubmit}
              className="border border-zinc-200/80 dark:border-zinc-800 rounded-2xl bg-white/75 dark:bg-zinc-900/50 p-6 sm:p-8 space-y-6"
            >
              {/* Report Type */}
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-2">
                  Report Type <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Report Type">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={reportType === 'lost'}
                    onClick={() => {
                      setReportType('lost');
                      clearFieldError('reportType');
                    }}
                    className={`px-4 py-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      reportType === 'lost'
                        ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-500/10 text-zinc-950 dark:text-white'
                        : 'border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/50 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-600'
                    }`}
                  >
                    <span className="block text-sm font-semibold">Lost Item</span>
                    <span className="block text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      I misplaced something
                    </span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={reportType === 'found'}
                    onClick={() => {
                      setReportType('found');
                      clearFieldError('reportType');
                    }}
                    className={`px-4 py-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      reportType === 'found'
                        ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-500/10 text-zinc-950 dark:text-white'
                        : 'border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/50 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-600'
                    }`}
                  >
                    <span className="block text-sm font-semibold">Found Item</span>
                    <span className="block text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      I found someone&apos;s item
                    </span>
                  </button>
                </div>
                {fieldErrors.reportType && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {fieldErrors.reportType}
                  </p>
                )}
              </div>

              {/* Item Title */}
              <div>
                <label
                  htmlFor="title"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                >
                  Item Title <span className="text-rose-500">*</span>
                </label>
                <input
                  id="title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    clearFieldError('title');
                  }}
                  placeholder="Black Samsung Galaxy S23"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500"
                />
                {fieldErrors.title && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {fieldErrors.title}
                  </p>
                )}
              </div>

              {/* Category & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="category"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                  >
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="category"
                    value={categoryId}
                    onChange={(e) => {
                      setCategoryId(e.target.value);
                      clearFieldError('categoryId');
                    }}
                    disabled={isLoadingCategories || categories.length === 0}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 disabled:opacity-60"
                  >
                    <option value="">
                      {isLoadingCategories
                        ? 'Loading categories...'
                        : categories.length === 0
                          ? 'No categories are available yet.'
                          : 'Select a category'}
                    </option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.categoryId && (
                    <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                      {fieldErrors.categoryId}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="dateLostFound"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                  >
                    Date {reportType === 'found' ? 'Found' : reportType === 'lost' ? 'Lost' : 'Lost / Found'}{' '}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="dateLostFound"
                    type="date"
                    value={dateLostFound}
                    onChange={(e) => {
                      setDateLostFound(e.target.value);
                      clearFieldError('dateLostFound');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500"
                  />
                  {fieldErrors.dateLostFound && (
                    <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                      {fieldErrors.dateLostFound}
                    </p>
                  )}
                </div>
              </div>

              {/* Location */}
              <div>
                <label
                  htmlFor="location"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                >
                  Location <span className="text-rose-500">*</span>
                </label>
                <input
                  id="location"
                  type="text"
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    clearFieldError('location');
                  }}
                  placeholder="Central Library, 2nd Floor"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500"
                />
                {fieldErrors.location && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {fieldErrors.location}
                  </p>
                )}
              </div>

              {/* Description */}
              <div>
                <label
                  htmlFor="description"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                >
                  Description <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="description"
                  rows={4}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    clearFieldError('description');
                  }}
                  placeholder="Describe the item, color, identifying marks, model, etc."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-700/80 bg-white/80 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 resize-y"
                />
                {fieldErrors.description && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {fieldErrors.description}
                  </p>
                )}
              </div>

              {/* Optional Item Photo Upload */}
              <div>
                <label
                  htmlFor="itemImage"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
                >
                  Item Photo <span className="text-zinc-400 font-normal">(Optional)</span>
                </label>

                <input
                  ref={fileInputRef}
                  id="itemImage"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="sr-only"
                />

                {previewUrl && selectedFile ? (
                  <div className="border border-zinc-200/90 dark:border-zinc-700/80 rounded-xl bg-white/60 dark:bg-zinc-800/40 p-3 space-y-3">
                    <div className="relative aspect-[16/10] w-full rounded-lg overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewUrl}
                        alt="Selected item preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-zinc-600 dark:text-zinc-400 truncate">
                        {selectedFile.name} ({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isSubmitting}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Change</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          disabled={isSubmitting}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200/80 dark:border-rose-900/50 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <X className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isSubmitting}
                    className="w-full px-4 py-6 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white/50 dark:bg-zinc-800/30 hover:border-emerald-500/70 dark:hover:border-emerald-500/60 hover:bg-white/80 dark:hover:bg-zinc-800/50 transition-colors flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-5 h-5 text-zinc-400 dark:text-zinc-500 mb-0.5" />
                    <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      Choose a photo from your device
                    </span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      JPG, PNG, or WEBP up to 5 MB
                    </span>
                  </button>
                )}

                {fieldErrors.imageFile && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {fieldErrors.imageFile}
                  </p>
                )}
              </div>

              {/* Submit Action */}
              <div className="pt-2 flex items-center justify-end gap-3 border-t border-zinc-100 dark:border-zinc-800/80">
                <Link
                  href="/"
                  className="px-4 py-2.5 text-sm font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors"
                >
                  Cancel
                </Link>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={isSubmitting || isLoadingCategories || categories.length === 0}
                  className="min-w-[165px]"
                >
                  {submitStage === 'uploading' ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Uploading image...</span>
                    </span>
                  ) : submitStage === 'reporting' ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Reporting item...</span>
                    </span>
                  ) : (
                    'Submit Report'
                  )}
                </Button>
              </div>
            </form>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
