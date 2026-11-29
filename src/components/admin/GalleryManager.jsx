import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle, CheckCircle2, Eye, EyeOff, ImagePlus, LoaderCircle,
  Pencil, Plus, RefreshCw, Save, Trash2, X,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import ImageCropper from "./ImageCropper";

const BUCKET = "society-images";
const emptyForm = {
  title: "", description: "", category: "", event_id: "",
  image_url: "", status: "published", sort_order: 0,
};

function isManagedStorageUrl(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const marker = `/storage/v1/object/public/${BUCKET}/`;
    const index = parsed.pathname.indexOf(marker);
    return index >= 0 ? decodeURIComponent(parsed.pathname.slice(index + marker.length)) : null;
  } catch {
    return null;
  }
}

export default function GalleryManager() {
  const [items, setItems] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [cropFile, setCropFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [draftUpload, setDraftUpload] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const [galleryResult, eventsResult] = await Promise.all([
      supabase.from("gallery_items").select("id,title,description,category,event_id,image_url,sort_order,status,created_at").order("sort_order", { ascending: true }).order("created_at", { ascending: false }),
      supabase.from("events").select("id,title,slug").order("event_date", { ascending: false }),
    ]);
    if (galleryResult.error) setError(galleryResult.error.message);
    else setItems(galleryResult.data || []);
    if (eventsResult.error) console.warn("Could not load event choices:", eventsResult.error.message);
    else setEvents(eventsResult.data || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  function openNew() {
    setEditingId(null);
    setForm({ ...emptyForm, sort_order: items.length ? Math.max(...items.map(x => Number(x.sort_order) || 0)) + 1 : 0 });
    setError(""); setSuccess(""); setFormOpen(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    setForm({
      title: item.title || "", description: item.description || "",
      category: item.category || "", event_id: item.event_id || "",
      image_url: item.image_url || "", status: item.status || "published",
      sort_order: item.sort_order ?? 0,
    });
    setError(""); setSuccess(""); setFormOpen(true);
  }

  async function handleCrop(blob, originalName) {
    setUploading(true); setError("");
    try {
      const safeName = originalName.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "gallery-image";
      const path = `gallery/${safeName}-${crypto.randomUUID()}.webp`;
      const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, blob, {
        contentType: "image/webp", cacheControl: "3600", upsert: false,
      });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
      if (!data?.publicUrl) throw new Error("Upload completed, but the public image URL could not be created.");
      if (draftUpload?.path) {
        await supabase.storage.from(BUCKET).remove([draftUpload.path]);
      }
      setDraftUpload({ path, url: data.publicUrl });
      setForm(current => ({ ...current, image_url: data.publicUrl }));
      setCropFile(null);
      setSuccess("Image cropped and uploaded. Save the gallery item to publish the change.");
    } catch (uploadError) {
      setError(uploadError.message || "The image could not be uploaded.");
    } finally { setUploading(false); }
  }

  async function discardDraft() {
    if (draftUpload?.path) {
      const { error: cleanupError } = await supabase.storage.from(BUCKET).remove([draftUpload.path]);
      if (cleanupError) console.warn("Could not remove an unused gallery draft upload:", cleanupError.message);
    }
    setDraftUpload(null);
    setFormOpen(false);
    setCropFile(null);
    setForm(emptyForm);
    setEditingId(null);
  }

  async function saveItem(event) {
    event.preventDefault(); setSaving(true); setError(""); setSuccess("");
    if (!form.image_url.trim()) {
      setError("Please upload an image or provide an image URL."); setSaving(false); return;
    }
    const record = {
      title: form.title.trim() || null,
      description: form.description.trim() || null,
      category: form.category.trim() || null,
      event_id: form.event_id || null,
      image_url: form.image_url.trim(),
      status: form.status,
      sort_order: Number(form.sort_order) || 0,
    };
    const result = editingId
      ? await supabase.from("gallery_items").update(record).eq("id", editingId)
      : await supabase.from("gallery_items").insert(record);
    if (result.error) {
      setError(result.error.message);
    } else {
      setSuccess(editingId ? "Gallery item updated." : "Gallery item added.");
      // Keep a newly uploaded object only when the saved record points to it.
      if (draftUpload?.path && record.image_url !== draftUpload.url) {
        await supabase.storage.from(BUCKET).remove([draftUpload.path]);
      }
      setDraftUpload(null);
      setFormOpen(false); setForm(emptyForm); setEditingId(null);
      await load();
    }
    setSaving(false);
  }

  async function toggleStatus(item) {
    const next = item.status === "published" ? "draft" : "published";
    const { error: updateError } = await supabase.from("gallery_items").update({ status: next }).eq("id", item.id);
    if (updateError) setError(updateError.message);
    else { setItems(previous => previous.map(x => x.id === item.id ? { ...x, status: next } : x)); setSuccess(`Image ${next === "published" ? "published" : "unpublished"}.`); }
  }

  async function deleteItem(item) {
    if (!window.confirm("Delete this gallery record? Its image will also be removed if it belongs to this site's gallery storage.")) return;
    setError(""); setSuccess("");
    const { error: deleteError } = await supabase.from("gallery_items").delete().eq("id", item.id);
    if (deleteError) { setError(deleteError.message); return; }
    setSuccess("Gallery item deleted.");
    const storagePath = isManagedStorageUrl(item.image_url);
    if (storagePath) {
      const [otherGallery, eventCover, eventGallery] = await Promise.all([
        supabase.from("gallery_items").select("id", { count: "exact", head: true }).eq("image_url", item.image_url),
        supabase.from("events").select("id", { count: "exact", head: true }).eq("cover_image_url", item.image_url),
        supabase.from("events").select("id", { count: "exact", head: true }).contains("gallery_urls", [item.image_url]),
      ]);
      const referenceCheckFailed = otherGallery.error || eventCover.error || eventGallery.error;
      const stillReferenced = (otherGallery.count || 0) > 0 || (eventCover.count || 0) > 0 || (eventGallery.count || 0) > 0;
      if (referenceCheckFailed) {
        setError("The gallery record was deleted, but the image was kept in Storage because its other references could not be checked safely.");
      } else if (!stillReferenced) {
        const { error: storageError } = await supabase.storage.from(BUCKET).remove([storagePath]);
        if (storageError) setError(`The gallery record was deleted, but its stored image could not be removed: ${storageError.message}`);
      }
    }
    setItems(previous => previous.filter(x => x.id !== item.id));
  }

  const inputClass = "mt-2 w-full rounded-lg border border-[#deded7] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#a52d36]";

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#a52d36]">Photo archive</p>
          <h1 className="mt-2 text-3xl font-bold">Gallery management</h1>
          <p className="mt-2 text-sm text-[#68716b]">Manage standalone photographs shown in the public gallery. Event photographs remain managed with their events.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={load} className="inline-flex items-center gap-2 rounded-lg border border-[#deded7] bg-white px-3 py-2.5 text-sm font-semibold"><RefreshCw size={16}/> Refresh</button>
          <button onClick={openNew} className="inline-flex items-center gap-2 rounded-lg bg-[#a52d36] px-4 py-2.5 text-sm font-semibold text-white"><Plus size={17}/> Add image</button>
        </div>
      </div>

      {error && <div className="mt-5 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={17}/>{error}</div>}
      {success && <div className="mt-5 flex items-start gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-800"><CheckCircle2 size={17}/>{success}</div>}

      {formOpen && (
        <form onSubmit={saveItem} className="mt-7 rounded-xl border border-[#e5e2da] bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-bold">{editingId ? "Edit gallery image" : "Add gallery image"}</h2>
            <button type="button" onClick={discardDraft} className="rounded-lg p-2 hover:bg-[#f7f6f2]" aria-label="Close"><X size={18}/></button>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-semibold">Title (optional)<input value={form.title} onChange={e => setForm({...form,title:e.target.value})} className={inputClass} maxLength={120}/></label>
            <label className="text-sm font-semibold">Category<input value={form.category} onChange={e => setForm({...form,category:e.target.value})} className={inputClass} placeholder="Relief drive, seminar, community..." maxLength={80}/></label>
            <label className="text-sm font-semibold md:col-span-2">Description<textarea value={form.description} onChange={e => setForm({...form,description:e.target.value})} className={inputClass} rows={3} maxLength={600}/></label>
            <label className="text-sm font-semibold">Related event (optional)<select value={form.event_id} onChange={e => setForm({...form,event_id:e.target.value})} className={inputClass}><option value="">No linked event</option>{events.map(event=><option key={event.id} value={event.id}>{event.title}</option>)}</select></label>
            <label className="text-sm font-semibold">Display order<input type="number" value={form.sort_order} onChange={e => setForm({...form,sort_order:e.target.value})} className={inputClass}/></label>
            <label className="text-sm font-semibold">Publication status<select value={form.status} onChange={e => setForm({...form,status:e.target.value})} className={inputClass}><option value="published">Published</option><option value="draft">Draft</option></select></label>
            <div className="text-sm font-semibold">Image
              {form.image_url && <img src={form.image_url} alt="Selected gallery" className="mt-2 h-40 w-full rounded-lg border object-cover"/>}
              <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#deded7] px-3 py-2.5 text-sm font-semibold hover:bg-[#f7f6f2]"><ImagePlus size={16}/>{uploading ? "Uploading…" : "Choose and crop image"}<input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={e => {const file=e.target.files?.[0]; if(file)setCropFile(file); e.target.value="";}}/></label>
              <input value={form.image_url} onChange={e => setForm({...form,image_url:e.target.value})} placeholder="Or paste an image URL" className={inputClass}/>
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3"><button type="button" onClick={discardDraft} className="rounded-lg border px-4 py-2.5 text-sm font-semibold">Cancel</button><button disabled={saving||uploading} className="inline-flex items-center gap-2 rounded-lg bg-[#a52d36] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{saving?<LoaderCircle className="animate-spin" size={16}/>:<Save size={16}/>} Save image</button></div>
        </form>
      )}

      {loading ? <div className="flex justify-center py-16"><LoaderCircle className="animate-spin text-[#a52d36]" size={28}/></div> : items.length ? (
        <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map(item=><article key={item.id} className="overflow-hidden rounded-xl border border-[#e5e2da] bg-white shadow-sm">
            <img src={item.image_url} alt={item.title || "Gallery photograph"} className="h-52 w-full bg-[#f7f6f2] object-cover"/>
            <div className="p-4">
              <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{item.title || "Untitled image"}</h3><p className="mt-1 text-xs text-[#929991]">{item.category || "Uncategorised"} · Order {item.sort_order}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${item.status==="published"?"bg-green-50 text-green-700":"bg-[#f7f6f2] text-[#68716b]"}`}>{item.status}</span></div>
              {item.description && <p className="mt-2 line-clamp-2 text-xs leading-5 text-[#68716b]">{item.description}</p>}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-[#eee] pt-3">
                <button onClick={()=>openEdit(item)} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold"><Pencil size={14}/> Edit</button>
                <button onClick={()=>toggleStatus(item)} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold">{item.status==="published"?<EyeOff size={14}/>:<Eye size={14}/>} {item.status==="published"?"Unpublish":"Publish"}</button>
                <button onClick={()=>deleteItem(item)} className="inline-flex items-center gap-1.5 rounded-lg border border-red-100 px-3 py-2 text-xs font-semibold text-red-700"><Trash2 size={14}/> Delete</button>
              </div>
            </div>
          </article>)}
        </div>
      ) : <div className="mt-8 rounded-xl border border-dashed border-[#deded7] bg-white p-12 text-center"><ImagePlus className="mx-auto text-[#a52d36]" size={30}/><h2 className="mt-4 font-bold">No gallery images yet</h2><p className="mt-2 text-sm text-[#929991]">Add your first photograph to start building the public archive.</p></div>}
      {cropFile && <ImageCropper key={cropFile.name+cropFile.size} file={cropFile} defaultRatio="4:3" onCancel={()=>setCropFile(null)} onApply={handleCrop}/>}
    </div>
  );
}
