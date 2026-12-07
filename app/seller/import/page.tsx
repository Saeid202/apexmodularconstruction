"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { 
  Upload, FileText, Database, 
  Sparkles, ArrowRight, Loader2, 
  CheckCircle2, AlertCircle, RefreshCcw 
} from "lucide-react";
import { createBrowserClient } from "@/lib/supabase/client";
import { processCatalogFile } from "@/app/actions/catalog-ingestion";

export default function BulkImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{batchId: string, count: number} | null>(null);
  const router = useRouter();

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const supabase = createBrowserClient();
      
      // 1. Upload to Storage (Private Bucket)
      const fileExt = file.name.split('.').pop();
      const filePath = `catalogs/${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from("temp-catalogs")
        .upload(filePath, file);

      if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);

      // 2. Call AI with the storage path
      const result = await processCatalogFile(filePath, file.name, file.type);
      
      if (result.success) {
        setSuccess({ batchId: result.batchId!, count: result.count! });
      } else {
        setError(result.error || "Failed to process file.");
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-8 space-y-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
          <Sparkles className="h-3.5 w-3.5" />
          AI catalog import
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
          Turn a supplier catalog into products
        </h1>
        <p className="max-w-2xl text-base text-gray-500">
          Upload a PDF, Excel or Word file. We find each product, pull its photo and specs, and you review everything before it goes live.
        </p>
      </div>

      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        {[
          { n: 1, title: "Upload", desc: "Drop your supplier file" },
          { n: 2, title: "Review", desc: "Edit details and pick categories" },
          { n: 3, title: "Publish", desc: "Save as drafts or go live" },
        ].map((step) => (
          <div key={step.n} className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">{step.n}</span>
            <div>
              <p className="text-sm font-semibold text-gray-900">{step.title}</p>
              <p className="text-xs text-gray-500">{step.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="space-y-4 md:col-span-2">
          <div
            className={`relative flex flex-col items-center justify-center space-y-5 rounded-3xl border-2 border-dashed p-12 text-center transition-all ${
              file ? "border-indigo-300 bg-indigo-50/50" : "border-gray-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/30"
            }`}
          >
            <input
              type="file"
              className="absolute inset-0 z-0 cursor-pointer opacity-0"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              accept=".pdf,.xlsx,.doc,.docx,.txt"
            />

            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-200">
              {file ? <FileText className="h-8 w-8" /> : <Upload className="h-8 w-8" />}
            </div>

            <div className="space-y-1">
              <h3 className="break-all text-xl font-bold text-gray-900">{file ? file.name : "Drop your catalog here"}</h3>
              <p className="text-sm text-gray-500">
                {file ? "Ready to go. Click the button below to start." : "or click to browse · PDF, Excel and Word files"}
              </p>
            </div>

            {file && !loading && !success && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleUpload();
                }}
                className="relative z-10 flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-md transition-all hover:bg-indigo-700 active:scale-95"
              >
                <Sparkles className="h-4 w-4" />
                Process with AI
              </button>
            )}

            {loading && (
              <div className="flex flex-col items-center space-y-3">
                <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
                <p className="animate-pulse text-sm font-medium text-gray-500">Finding products, photos and specs… this can take a minute.</p>
              </div>
            )}
          </div>

          {error && (
            <div className="flex items-center gap-3 rounded-2xl border border-red-100 bg-red-50 p-4">
              <AlertCircle className="h-5 w-5 shrink-0 text-red-500" />
              <p className="text-sm font-medium text-red-600">{error}</p>
            </div>
          )}

          {success && (
            <div className="flex flex-col items-center space-y-4 rounded-3xl border border-emerald-100 bg-emerald-50 p-8 text-center animate-in zoom-in duration-500">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-bold text-emerald-900">All done!</h3>
                <p className="text-sm text-emerald-700">We found {success.count} product{success.count === 1 ? "" : "s"}. Nothing is live yet.</p>
              </div>
              <button
                onClick={() => router.push(`/seller/import/${success.batchId}`)}
                className="flex items-center gap-2 rounded-xl bg-gray-900 px-6 py-3 text-sm font-semibold text-white transition-transform hover:scale-105"
              >
                Review products
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="space-y-4 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
            <h4 className="text-sm font-bold text-gray-900">How it helps</h4>
            <div className="space-y-4">
              {[
                { icon: "✂️", title: "Smart slicing", desc: "Finds each product and its own photo in multi-page catalogs." },
                { icon: "🌐", title: "Auto-translate", desc: "Chinese specs become clear English business terms." },
                { icon: "🛡️", title: "Draft-safe", desc: "Nothing goes live without your approval." },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-base">{item.icon}</span>
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{item.title}</p>
                    <p className="text-xs leading-relaxed text-gray-500">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl bg-gray-50 px-4 py-3 text-xs text-gray-500">
            <Database className="h-4 w-4 shrink-0 text-gray-400" />
            Saved securely to your product catalog
          </div>
        </div>
      </div>
    </div>
  );
}
