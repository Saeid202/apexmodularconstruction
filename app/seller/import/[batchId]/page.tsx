"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { createBrowserClient } from "@/lib/supabase/client";
import { 
  CheckCircle2, AlertCircle, Trash2, 
  ChevronRight, Save, Rocket, Loader2,
  Table, LayoutGrid, Filter, Search as SearchIcon, Image as ImageIcon, Upload, Pencil, X
} from "lucide-react";
import { publishImportBatch } from "@/app/actions/import-publish";

const CP_PURPLE = "#1F2937";
const CP_GOLD = "#D4AF37";

export default function IngestionReviewPage() {
  const { batchId } = useParams();
  const [drafts, setDrafts] = useState<any[]>([]);
  const [batch, setBatch] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState<{ id: string; name: string; slug: string; parent_id: string | null }[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const supabase = createBrowserClient();
  const router = useRouter();

  useEffect(() => {
    async function fetchData() {
      const { data: batchData } = await supabase.from("ingestion_batches").select("*").eq("id", batchId).single();
      const { data: draftData } = await supabase.from("product_drafts").select("*").eq("batch_id", batchId);
      const { data: categoryData } = await supabase.from("categories").select("id, name, slug, parent_id").order("name");

      setBatch(batchData);
      setCategories(categoryData || []);
      setDrafts((draftData || []).map((d) => ({
        ...d,
        specifications: Object.fromEntries(
          Object.entries(d.specifications ?? {}).map(([key, value]) => [
            key,
            typeof value === "string" ? value : JSON.stringify(value),
          ])
        ),
      })));
      setLoading(false);
    }
    fetchData();
  }, [batchId]);

  useEffect(() => {
    if (!previewUrl && !editingId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setPreviewUrl(null);
      setEditingId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [previewUrl, editingId]);

  const updateDraft = (id: string, field: string, value: any) => {
    setDrafts(prev => prev.map(d => d.id === id ? { ...d, [field]: value } : d));
  };

  const publishAll = async (mode: "draft" | "publish") => {
    const missingCategory = drafts.find((d) => !categories.some((c) => c.slug === d.category_slug));
    if (missingCategory) {
      alert(`Choose a category for "${missingCategory.name || "Untitled product"}" first.`);
      return;
    }

    setSaving(true);
    try {
      const result = await publishImportBatch(
        String(batchId),
        drafts.map((d) => ({
          id: d.id,
          name: d.name || "",
          description: d.description || d.ai_metadata?.image_description || "",
          price: Number(d.price) || 0,
          category_slug: d.category_slug,
          specifications: d.specifications || {},
        })),
        mode
      );
      if (!result.success) throw new Error(result.error);

      alert(
        mode === "draft"
          ? `Saved ${result.count} products as drafts. Open them from Products to edit and publish.`
          : `Published ${result.count} products to the live store!`
      );
      router.push("/seller/products");
    } catch (err: any) {
      console.error(err);
      alert("Failed: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const editingDraft = drafts.find((d) => d.id === editingId) ?? null;

  if (loading) {
    return (
      <div className="h-screen flex flex-col items-center justify-center space-y-4">
        <Loader2 className="w-12 h-12 animate-spin" style={{ color: CP_PURPLE }} />
        <p className="text-xs font-black text-gray-400 uppercase tracking-widest animate-pulse">Loading Extraction Results...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto py-12 px-6">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
        <div className="space-y-4">
          <div className="flex items-center space-x-3 text-xs font-black uppercase tracking-widest text-gray-400">
            <span>Import Center</span>
            <ChevronRight className="w-4 h-4" />
            <span className="text-black">Review Board</span>
          </div>
          <h1 className="text-4xl font-[1000] text-black tracking-tighter">
            Reviewing <span style={{ color: CP_PURPLE }}>{batch?.file_name}</span>
          </h1>
          <p className="text-gray-400 font-bold uppercase text-[10px] tracking-[0.4em]">
            {drafts.length} Products Found • {batch?.status === 'completed' ? 'Extraction Ready' : 'Processing...'}
          </p>
        </div>

        <div className="flex items-center space-x-4">
          <button className="flex items-center space-x-2 px-6 py-3 border-2 rounded-2xl text-[10px] font-black uppercase tracking-widest text-gray-500 hover:bg-gray-50 transition-colors">
            <Trash2 className="w-4 h-4" />
            <span>Discard Batch</span>
          </button>
          <button
            onClick={() => publishAll("draft")}
            disabled={saving || drafts.length === 0}
            className="flex items-center space-x-2 px-6 py-4 border-2 border-gray-800 rounded-[24px] text-[10px] font-black uppercase tracking-widest text-gray-800 hover:bg-gray-100 transition-colors disabled:opacity-30"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Save as Drafts</span>
          </button>
          <button 
            onClick={() => publishAll("publish")}
            disabled={saving || drafts.length === 0}
            className="flex items-center space-x-3 px-10 py-5 rounded-[24px] text-white font-black text-xs tracking-widest uppercase shadow-2xl transition-all hover:scale-105 active:scale-95 disabled:opacity-30"
            style={{ backgroundColor: CP_PURPLE }}
          >
            {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Rocket className="w-5 h-5" />}
            <span>Publish Live</span>
          </button>
        </div>
      </div>

      {/* Review Grid */}
      <div className="bg-white border-2 rounded-[48px] overflow-hidden shadow-sm" style={{ borderColor: `${CP_PURPLE}08` }}>
        <div className="p-6 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2 bg-white border px-4 py-2 rounded-xl text-xs font-bold text-gray-600">
              <Table className="w-4 h-4" />
              <span>Table View</span>
            </div>
            <div className="flex items-center space-x-2 px-4 py-2 text-xs font-bold text-gray-400">
              <LayoutGrid className="w-4 h-4" />
              <span>Grid View</span>
            </div>
          </div>
          <div className="relative">
             <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
             <input type="text" placeholder="Search extracted items..." className="pl-12 pr-6 py-2 rounded-xl border border-gray-200 text-xs focus:ring-amber-200" />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50">
                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Status</th>
                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Image</th>
                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Product Name</th>
                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Category</th>
                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Price (CAD)</th>
                <th className="px-8 py-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {drafts.map((draft) => (
                <tr key={draft.id} className="group hover:bg-gray-50/50 transition-colors">
                  <td className="px-8 py-6">
                    <div className="flex items-center space-x-2">
                       <CheckCircle2 className="w-4 h-4 text-green-500" />
                       <span className="text-[10px] font-black uppercase tracking-widest text-green-600">Extracted</span>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    {draft.main_image_url ? (
                      <button
                        type="button"
                        onClick={() => setPreviewUrl(draft.main_image_url)}
                        aria-label={`Enlarge image of ${draft.name}`}
                        className="block cursor-zoom-in rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400"
                      >
                        <img src={draft.main_image_url} alt="Product" className="w-16 h-16 object-cover rounded-xl border-2 border-gray-100 transition-transform hover:scale-105" />
                      </button>
                    ) : (
                      <label className="flex flex-col items-center justify-center w-16 h-16 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200 cursor-pointer hover:bg-gray-100 transition-colors group/upload">
                        <Upload className="w-4 h-4 text-gray-400 group-hover/upload:text-amber-500 mb-1" />
                        <span className="text-[8px] font-bold text-gray-400 uppercase">Upload</span>
                        {/* In a real implementation, you'd add an input[type="file"] here and upload to Supabase storage */}
                      </label>
                    )}
                  </td>
                  <td className="px-8 py-6">
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-[10px] font-black text-gray-800">PAGE {draft.page_number}</span>
                        <input 
                          type="text" 
                          className="flex-1 bg-transparent border-b border-transparent hover:border-gray-200 focus:border-amber-500 focus:ring-0 font-black text-lg p-1 text-black placeholder:text-gray-200 transition-colors"
                          value={draft.name || ''}
                          onChange={(e) => updateDraft(draft.id, 'name', e.target.value)}
                          placeholder="Enter product name..."
                        />
                      </div>
                      <p className="text-[10px] text-gray-400 italic font-medium line-clamp-2">AI Vision: "{draft.ai_metadata?.image_description}"</p>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <select
                      aria-label={`Category for ${draft.name}`}
                      value={categories.some((c) => c.slug === draft.category_slug) ? draft.category_slug : ""}
                      onChange={(e) => updateDraft(draft.id, 'category_slug', e.target.value)}
                      className={`max-w-[190px] rounded-lg border px-3 py-2 text-xs font-bold ${
                        categories.some((c) => c.slug === draft.category_slug)
                          ? 'border-gray-200 bg-white text-gray-800'
                          : 'border-red-300 bg-red-50 text-red-600'
                      }`}
                    >
                      <option value="">Choose category…</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.slug}>{c.parent_id ? `— ${c.name}` : c.name}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center space-x-2">
                      <span className="text-gray-300 font-black">$</span>
                      <input 
                        type="number" 
                        className="w-24 bg-transparent border-b border-transparent hover:border-gray-200 focus:border-amber-500 focus:ring-0 font-black text-lg p-1 text-black transition-colors"
                        value={draft.price || ''}
                        onChange={(e) => updateDraft(draft.id, 'price', e.target.value)}
                        placeholder="0.00"
                      />
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingId(draft.id)}
                        className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-[10px] font-black uppercase tracking-widest text-gray-700 hover:border-amber-400 hover:bg-amber-50"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {drafts.length === 0 && (
           <div className="p-20 text-center space-y-4">
              <AlertCircle className="w-12 h-12 text-gray-200 mx-auto" />
              <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">No products found in this batch.</p>
           </div>
        )}
      </div>

      {previewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Image preview"
          onClick={() => setPreviewUrl(null)}
          className="fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-black/80 p-6"
        >
          <button
            type="button"
            onClick={() => setPreviewUrl(null)}
            aria-label="Close preview"
            className="absolute right-6 top-6 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
          >
            <X className="h-6 w-6" />
          </button>
          <img src={previewUrl} alt="Product preview" className="max-h-full max-w-full rounded-xl bg-white object-contain" />
        </div>
      )}

      {editingDraft && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit product"
          onClick={() => setEditingId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-gray-900">Edit product</h2>
              <button type="button" onClick={() => setEditingId(null)} aria-label="Close" className="rounded-full p-1.5 hover:bg-gray-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            {editingDraft.main_image_url && (
              <img src={editingDraft.main_image_url} alt="" className="h-40 w-full rounded-xl border border-gray-100 bg-gray-50 object-contain" />
            )}
            <label className="block space-y-1">
              <span className="text-xs font-bold text-gray-600">Product name</span>
              <input
                value={editingDraft.name || ""}
                onChange={(e) => updateDraft(editingDraft.id, "name", e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
              />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-gray-600">Price (CAD)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editingDraft.price ?? ""}
                  onChange={(e) => updateDraft(editingDraft.id, "price", e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-gray-600">Category</span>
                <select
                  value={categories.some((c) => c.slug === editingDraft.category_slug) ? editingDraft.category_slug : ""}
                  onChange={(e) => updateDraft(editingDraft.id, "category_slug", e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
                >
                  <option value="">Choose category…</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>{c.parent_id ? `— ${c.name}` : c.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-gray-600">Description</span>
              <textarea
                rows={4}
                value={editingDraft.description ?? editingDraft.ai_metadata?.image_description ?? ""}
                onChange={(e) => updateDraft(editingDraft.id, "description", e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
              />
            </label>
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-600">Specifications</p>
              {Object.entries(editingDraft.specifications as Record<string, string>).map(([key, value]) => (
                <div key={key} className="grid grid-cols-[1fr_1.5fr_auto] gap-2">
                  <input
                    readOnly
                    value={key}
                    aria-label="Specification name"
                    className="rounded-lg border border-gray-100 bg-gray-50 px-3 py-2 text-sm font-semibold"
                  />
                  <input
                    value={value}
                    aria-label={`${key} value`}
                    onChange={(e) => updateDraft(editingDraft.id, "specifications", { ...editingDraft.specifications, [key]: e.target.value })}
                    className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    aria-label={`Remove ${key}`}
                    onClick={() => {
                      const { [key]: _removed, ...rest } = editingDraft.specifications;
                      updateDraft(editingDraft.id, "specifications", rest);
                    }}
                    className="rounded-lg p-2 text-gray-400 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="rounded-xl px-6 py-2.5 text-xs font-black uppercase tracking-widest text-white"
                style={{ backgroundColor: CP_PURPLE }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
