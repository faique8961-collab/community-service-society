import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle, CheckCircle2, ImagePlus, LoaderCircle, RefreshCw, Save,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import ImageCropper from "./ImageCropper";

const BUCKET = "society-images";
const HOMEPAGE_KEY = "homepage";
const CONTENT_KEY = "site_content";

const HOMEPAGE_DEFAULTS = {
  eyebrow: "A student-led welfare initiative · Est. 2022",
  titleLine1: "Small acts.", titleEmphasis: "Lasting", titleLine2: "impact.",
  description: "We bring people together to make compassion practical — supporting vulnerable communities through service, generosity, and collective action.",
  primaryCtaLabel: "Explore our work", primaryCtaUrl: "/events",
  secondaryCtaLabel: "Discover our story", secondaryCtaUrl: "/about",
  heroImageUrl: "/images/initiatives/clothing-drive-2026-3.jpg",
  heroImageAlt: "MCS volunteers at the 2026 clothing drive",
  photoCaptionEyebrow: "COMMUNITY IN ACTION · 2026", photoCaptionTitle: "Giving, together.",
};

const CONTENT_DEFAULTS = {
  about: {
    heroEyebrow: "Our story", heroTitle: "Rooted in service. Driven by compassion.",
    heroDescription: "A student-led welfare initiative bringing the MCS community together through practical acts of care.",
    historyEyebrow: "Our beginnings", historyTitle: "A society built around service.",
    historyText: "", mission: "", homeIntroEyebrow: "Who we are", homeIntroTitle: "Service is not a moment. It is a commitment.", homeIntroLinkLabel: "More about the society",
    valuesEyebrow: "Our approach", valuesTitle: "Compassion, made practical.",
    valuesDescription: "We focus on responding to real needs with thoughtful, collective action.",
    value1Title: "Human dignity", value1Description: "Supporting people with care, respect, and consideration.",
    value2Title: "Collective effort", value2Description: "Bringing students and the wider community together.",
    value3Title: "Meaningful service", value3Description: "Turning good intentions into practical assistance.",
  },
  contact: {
    heroEyebrow: "Be part of something meaningful", heroTitle: "Good grows when we grow it together.",
    heroDescription: "Interested in volunteering, contributing, or collaborating? Get in touch with the MCS Community Service Society.",
    introEyebrow: "Volunteer with us", introTitle: "Your time can make a difference.",
    introDescription: "Follow our social media for announcements and opportunities, or contact the society's representatives for volunteer enquiries.",
    publicEmail: "", publicAddress: "", presidentName: "Omer Nadeem", presidentPhone: "", generalSecretaryName: "Hanya Yousaf", generalSecretaryPhone: "",
  },
  social: {
    instagramUrl: "https://www.instagram.com/mcscommunityservice/", instagramHandle: "@mcscommunityservice",
    facebookUrl: "", linkedinUrl: "", youtubeUrl: "",
  },
  branding: {
    nameLine1: "MCS COMMUNITY", nameLine2: "SERVICE SOCIETY",
    societyLogoUrl: "/images/branding/society-logo.webp", universityLogoUrl: "/images/branding/university-logo.webp",
    footerTaglineLine1: "For people. With purpose.", footerTaglineLine2: "Through service.",
    footerEstablishment: "EST. 2022 · MCS", universityCaption: "MILITARY COLLEGE OF SIGNALS · RAWALPINDI",
  },
};

function managedStoragePath(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const marker = `/storage/v1/object/public/${BUCKET}/`;
    const index = parsed.pathname.indexOf(marker);
    return index >= 0 ? decodeURIComponent(parsed.pathname.slice(index + marker.length)) : null;
  } catch { return null; }
}

function Field({ label, value, onChange, multiline = false, placeholder = "", wide = false, type = "text" }) {
  const className = `mt-2 w-full rounded-lg border border-[#deded7] bg-white px-3 py-2.5 text-sm text-[#252a26] outline-none transition focus:border-[#a52d36] ${wide ? "md:col-span-2" : ""}`;
  return (
    <label className={`block text-sm font-semibold text-[#46524a] ${wide ? "md:col-span-2" : ""}`}>
      {label}
      {multiline
        ? <textarea rows={3} value={value ?? ""} onChange={e => onChange(e.target.value)} placeholder={placeholder} className={`${className} min-h-24`} />
        : <input type={type} value={value ?? ""} onChange={e => onChange(e.target.value)} placeholder={placeholder} className={className} />}
    </label>
  );
}

function Section({ title, description, children }) {
  return <section className="rounded-xl border border-[#e5e2da] bg-white p-5 shadow-sm sm:p-6"><div><h2 className="text-lg font-bold">{title}</h2>{description && <p className="mt-1 text-sm text-[#929991]">{description}</p>}</div><div className="mt-5 grid gap-4 md:grid-cols-2">{children}</div></section>;
}

export default function SiteSettingsManager() {
  const [homepage, setHomepage] = useState(HOMEPAGE_DEFAULTS);
  const [content, setContent] = useState(CONTENT_DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [savingSection, setSavingSection] = useState("");
  const [uploading, setUploading] = useState(false);
  const [cropFile, setCropFile] = useState(null);
  const [draftUpload, setDraftUpload] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [lastSavedImage, setLastSavedImage] = useState(HOMEPAGE_DEFAULTS.heroImageUrl);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const { data, error: queryError } = await supabase.from("site_settings").select("key,value").in("key", [HOMEPAGE_KEY, CONTENT_KEY]).eq("is_public", true);
    if (queryError) {
      setError(`Could not load website settings: ${queryError.message}`);
    } else {
      const records = Object.fromEntries((data || []).map(row => [row.key, row.value || {}]));
      const nextHomepage = { ...HOMEPAGE_DEFAULTS, ...(records[HOMEPAGE_KEY] || {}) };
      const savedContent = records[CONTENT_KEY] || {};
      setHomepage(nextHomepage);
      setContent({
        about: { ...CONTENT_DEFAULTS.about, ...(savedContent.about || {}) },
        contact: { ...CONTENT_DEFAULTS.contact, ...(savedContent.contact || {}) },
        social: { ...CONTENT_DEFAULTS.social, ...(savedContent.social || {}) },
        branding: { ...CONTENT_DEFAULTS.branding, ...(savedContent.branding || {}) },
      });
      setLastSavedImage(nextHomepage.heroImageUrl || HOMEPAGE_DEFAULTS.heroImageUrl);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  function updateHomepage(field, value) { setHomepage(current => ({ ...current, [field]: value })); }
  function updateContent(section, field, value) {
    setContent(current => ({ ...current, [section]: { ...current[section], [field]: value } }));
  }

  async function saveRecord(key, value, label) {
    setSavingSection(label); setError(""); setSuccess("");
    const { error: saveError } = await supabase.from("site_settings").upsert({ key, value, is_public: true, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (saveError) setError(`Could not save ${label.toLowerCase()}: ${saveError.message}`);
    else setSuccess(`${label} saved. The public website will use the updated information.`);
    setSavingSection("");
    return !saveError;
  }

  async function saveHomepage(event) {
    event.preventDefault();
    const missing = [["Heading", homepage.titleLine1], ["Description", homepage.description], ["Main button text", homepage.primaryCtaLabel], ["Main button link", homepage.primaryCtaUrl]].find(([, value]) => !String(value || "").trim());
    if (missing) { setError(`${missing[0]} is required.`); return; }
    const saved = await saveRecord(HOMEPAGE_KEY, homepage, "Homepage");
    if (!saved) return;
    const previousPath = managedStoragePath(lastSavedImage);
    const nextPath = managedStoragePath(homepage.heroImageUrl);
    if (previousPath && previousPath !== nextPath) {
      const { error: cleanupError } = await supabase.storage.from(BUCKET).remove([previousPath]);
      if (cleanupError) console.warn("Could not remove previous homepage image:", cleanupError.message);
    }
    setLastSavedImage(homepage.heroImageUrl);
    setDraftUpload(null);
  }

  async function saveContentSection(event, section, label) {
    event.preventDefault();
    const nextContent = { ...content, [section]: { ...content[section] } };
    const saved = await saveRecord(CONTENT_KEY, nextContent, label);
    if (saved) setContent(nextContent);
  }

  async function handleCrop(blob, originalName) {
    setUploading(true); setError(""); setSuccess("");
    try {
      const safeName = originalName.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "homepage-hero";
      const path = `site-settings/${safeName}-${crypto.randomUUID()}.webp`;
      const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/webp", cacheControl: "3600", upsert: false });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
      if (!data?.publicUrl) throw new Error("The image uploaded, but its public URL could not be created.");
      if (draftUpload?.path) await supabase.storage.from(BUCKET).remove([draftUpload.path]);
      setDraftUpload({ path, url: data.publicUrl });
      updateHomepage("heroImageUrl", data.publicUrl);
      setCropFile(null);
      setSuccess("Hero image uploaded. Save Homepage to apply it to the website.");
    } catch (uploadError) { setError(uploadError.message || "The image could not be uploaded."); }
    finally { setUploading(false); }
  }

  async function discardUnsavedImage() {
    if (draftUpload?.path) await supabase.storage.from(BUCKET).remove([draftUpload.path]);
    setDraftUpload(null); setCropFile(null);
    setHomepage(current => ({ ...current, heroImageUrl: lastSavedImage }));
    setError(""); setSuccess("Unsaved image selection discarded.");
  }

  const label = "block text-sm font-semibold text-[#46524a]";
  if (loading) return <div className="flex min-h-64 items-center justify-center"><LoaderCircle size={27} className="animate-spin text-[#a52d36]" /></div>;

  return <div>
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#a52d36]">Super Admin workspace</p><h1 className="mt-2 text-3xl font-bold">Website customization</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#68716b]">Manage the homepage, About page, contact details, social accounts and website branding. Save each section independently.</p></div><button type="button" onClick={load} className="inline-flex items-center gap-2 rounded-lg border border-[#deded7] bg-white px-3 py-2.5 text-sm font-semibold"><RefreshCw size={16}/> Refresh</button></div>
    {error && <div className="mt-5 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={17} className="mt-0.5 shrink-0"/>{error}</div>}
    {success && <div className="mt-5 flex items-start gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-800"><CheckCircle2 size={17} className="mt-0.5 shrink-0"/>{success}</div>}

    <form onSubmit={saveHomepage} className="mt-7 space-y-5">
      <Section title="Homepage introduction" description="Edit the main banner visitors see on the homepage.">
        <Field label="Small introductory line" value={homepage.eyebrow} onChange={v=>updateHomepage("eyebrow",v)} wide/>
        <Field label="Heading — first line" value={homepage.titleLine1} onChange={v=>updateHomepage("titleLine1",v)}/>
        <Field label="Heading — highlighted word" value={homepage.titleEmphasis} onChange={v=>updateHomepage("titleEmphasis",v)}/>
        <Field label="Heading — final phrase" value={homepage.titleLine2} onChange={v=>updateHomepage("titleLine2",v)}/>
        <Field label="Description" value={homepage.description} onChange={v=>updateHomepage("description",v)} multiline wide/>
      </Section>
      <Section title="Homepage buttons" description="Choose what each button says and where it takes visitors.">
        <Field label="Main button text" value={homepage.primaryCtaLabel} onChange={v=>updateHomepage("primaryCtaLabel",v)}/>
        <Field label="Main button link" value={homepage.primaryCtaUrl} onChange={v=>updateHomepage("primaryCtaUrl",v)} placeholder="/events or https://…"/>
        <Field label="Second button text" value={homepage.secondaryCtaLabel} onChange={v=>updateHomepage("secondaryCtaLabel",v)}/>
        <Field label="Second button link" value={homepage.secondaryCtaUrl} onChange={v=>updateHomepage("secondaryCtaUrl",v)} placeholder="/about or https://…"/>
      </Section>
      <Section title="Homepage hero photograph" description="The existing cropper compresses the image before uploading it to your society-images bucket.">
        <div className="md:col-span-2">{homepage.heroImageUrl && <img src={homepage.heroImageUrl} alt="Homepage hero preview" className="max-h-72 w-full rounded-xl border border-[#e5e2da] bg-[#f7f6f2] object-cover"/>}<div className="mt-4 flex flex-wrap gap-3"><label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#deded7] px-4 py-3 text-sm font-semibold"><ImagePlus size={17}/>{uploading?"Uploading…":"Choose and crop photograph"}<input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={e=>{const file=e.target.files?.[0];if(file)setCropFile(file);e.target.value="";}}/></label>{draftUpload&&<button type="button" onClick={discardUnsavedImage} className="rounded-lg border border-red-100 px-4 py-3 text-sm font-semibold text-red-700">Discard unsaved image</button>}</div></div>
        <Field label="Photograph alternative text" value={homepage.heroImageAlt} onChange={v=>updateHomepage("heroImageAlt",v)}/>
        <Field label="Photo caption — small line" value={homepage.photoCaptionEyebrow} onChange={v=>updateHomepage("photoCaptionEyebrow",v)}/>
        <Field label="Photo caption — main text" value={homepage.photoCaptionTitle} onChange={v=>updateHomepage("photoCaptionTitle",v)} wide/>
      </Section>
      <div className="flex flex-wrap items-center gap-3"><button disabled={savingSection!==""||uploading} className="inline-flex items-center gap-2 rounded-lg bg-[#a52d36] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{savingSection==="Homepage"?<LoaderCircle size={17} className="animate-spin"/>:<Save size={17}/>}Save homepage changes</button><span className="text-xs text-[#929991]">Changes appear on the homepage after saving.</span></div>
    </form>

    <form onSubmit={e=>saveContentSection(e,"about","About page")} className="mt-8 space-y-5">
      <Section title="About Us" description="Control the About page introduction, history, mission and values.">
        <Field label="Page eyebrow" value={content.about.heroEyebrow} onChange={v=>updateContent("about","heroEyebrow",v)}/>
        <Field label="Page heading" value={content.about.heroTitle} onChange={v=>updateContent("about","heroTitle",v)}/>
        <Field label="Page description" value={content.about.heroDescription} onChange={v=>updateContent("about","heroDescription",v)} multiline wide/>
        <Field label="History eyebrow" value={content.about.historyEyebrow} onChange={v=>updateContent("about","historyEyebrow",v)}/>
        <Field label="History heading" value={content.about.historyTitle} onChange={v=>updateContent("about","historyTitle",v)}/>
        <Field label="History text" value={content.about.historyText} onChange={v=>updateContent("about","historyText",v)} multiline wide placeholder="Leave blank to use the existing society history."/>
        <Field label="Mission statement" value={content.about.mission} onChange={v=>updateContent("about","mission",v)} multiline wide placeholder="Leave blank to use the existing society mission."/>
        <Field label="Homepage introduction eyebrow" value={content.about.homeIntroEyebrow} onChange={v=>updateContent("about","homeIntroEyebrow",v)}/>
        <Field label="Homepage introduction heading" value={content.about.homeIntroTitle} onChange={v=>updateContent("about","homeIntroTitle",v)}/>
        <Field label="Homepage About link text" value={content.about.homeIntroLinkLabel} onChange={v=>updateContent("about","homeIntroLinkLabel",v)} wide/>
        <Field label="Values eyebrow" value={content.about.valuesEyebrow} onChange={v=>updateContent("about","valuesEyebrow",v)}/>
        <Field label="Values heading" value={content.about.valuesTitle} onChange={v=>updateContent("about","valuesTitle",v)}/>
        <Field label="Values introduction" value={content.about.valuesDescription} onChange={v=>updateContent("about","valuesDescription",v)} multiline wide/>
        {[1,2,3].map(n=><div key={n} className="md:col-span-2 grid gap-4 rounded-lg border border-[#eee] p-4 md:grid-cols-2"><p className="text-sm font-bold md:col-span-2">Value {n}</p><Field label="Title" value={content.about[`value${n}Title`]} onChange={v=>updateContent("about",`value${n}Title`,v)}/><Field label="Description" value={content.about[`value${n}Description`]} onChange={v=>updateContent("about",`value${n}Description`,v)} multiline/></div>)}
      </Section>
      <button disabled={savingSection!==""} className="inline-flex items-center gap-2 rounded-lg bg-[#a52d36] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{savingSection==="About page"?<LoaderCircle size={17} className="animate-spin"/>:<Save size={17}/>}Save About Us</button>
    </form>

    <form onSubmit={e=>saveContentSection(e,"contact","Contact information")} className="mt-8 space-y-5">
      <Section title="Contact information" description="Edit the Get Involved page and the two contact cards. Phone numbers should include the country code, e.g. +92.">
        <Field label="Page eyebrow" value={content.contact.heroEyebrow} onChange={v=>updateContent("contact","heroEyebrow",v)}/>
        <Field label="Page heading" value={content.contact.heroTitle} onChange={v=>updateContent("contact","heroTitle",v)}/>
        <Field label="Page description" value={content.contact.heroDescription} onChange={v=>updateContent("contact","heroDescription",v)} multiline wide/>
        <Field label="Volunteer section eyebrow" value={content.contact.introEyebrow} onChange={v=>updateContent("contact","introEyebrow",v)}/>
        <Field label="Volunteer section heading" value={content.contact.introTitle} onChange={v=>updateContent("contact","introTitle",v)}/>
        <Field label="Volunteer section text" value={content.contact.introDescription} onChange={v=>updateContent("contact","introDescription",v)} multiline wide/>
        <Field label="Public contact email" value={content.contact.publicEmail} onChange={v=>updateContent("contact","publicEmail",v)} placeholder="society@example.com" type="email"/>
        <Field label="Society address / location" value={content.contact.publicAddress} onChange={v=>updateContent("contact","publicAddress",v)} placeholder="Military College of Signals, Rawalpindi"/>
        <Field label="President name" value={content.contact.presidentName} onChange={v=>updateContent("contact","presidentName",v)}/>
        <Field label="President phone" value={content.contact.presidentPhone} onChange={v=>updateContent("contact","presidentPhone",v)} placeholder="+92…" type="tel"/>
        <Field label="General Secretary name" value={content.contact.generalSecretaryName} onChange={v=>updateContent("contact","generalSecretaryName",v)}/>
        <Field label="General Secretary phone" value={content.contact.generalSecretaryPhone} onChange={v=>updateContent("contact","generalSecretaryPhone",v)} placeholder="+92…" type="tel"/>
      </Section>
      <button disabled={savingSection!==""} className="inline-flex items-center gap-2 rounded-lg bg-[#a52d36] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{savingSection==="Contact information"?<LoaderCircle size={17} className="animate-spin"/>:<Save size={17}/>}Save contact information</button>
    </form>

    <form onSubmit={e=>saveContentSection(e,"social","Social media links")} className="mt-8 space-y-5">
      <Section title="Social media" description="Add or update official social media accounts. Leave unused platforms blank; they will not appear on the public website.">
        <Field label="Instagram profile URL" value={content.social.instagramUrl} onChange={v=>updateContent("social","instagramUrl",v)} placeholder="https://instagram.com/…"/>
        <Field label="Instagram display handle" value={content.social.instagramHandle} onChange={v=>updateContent("social","instagramHandle",v)}/>
        <Field label="Facebook page URL" value={content.social.facebookUrl} onChange={v=>updateContent("social","facebookUrl",v)}/>
        <Field label="LinkedIn page URL" value={content.social.linkedinUrl} onChange={v=>updateContent("social","linkedinUrl",v)}/>
        <Field label="YouTube channel URL" value={content.social.youtubeUrl} onChange={v=>updateContent("social","youtubeUrl",v)}/>
      </Section>
      <button disabled={savingSection!==""} className="inline-flex items-center gap-2 rounded-lg bg-[#a52d36] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{savingSection==="Social media links"?<LoaderCircle size={17} className="animate-spin"/>:<Save size={17}/>}Save social links</button>
    </form>

    <form onSubmit={e=>saveContentSection(e,"branding","Website branding")} className="mt-8 space-y-5">
      <Section title="Website branding" description="Change the name and logo URLs shown in the header and footer. For logos, paste a public image URL from the society-images bucket or an existing website asset.">
        <Field label="Brand name — first line" value={content.branding.nameLine1} onChange={v=>updateContent("branding","nameLine1",v)}/>
        <Field label="Brand name — second line" value={content.branding.nameLine2} onChange={v=>updateContent("branding","nameLine2",v)}/>
        <Field label="Society logo image URL" value={content.branding.societyLogoUrl} onChange={v=>updateContent("branding","societyLogoUrl",v)} wide placeholder="/images/branding/society-logo.webp or https://…"/>
        <Field label="University logo image URL" value={content.branding.universityLogoUrl} onChange={v=>updateContent("branding","universityLogoUrl",v)} wide placeholder="/images/branding/university-logo.webp or https://…"/>
        <Field label="Footer tagline — first line" value={content.branding.footerTaglineLine1} onChange={v=>updateContent("branding","footerTaglineLine1",v)}/>
        <Field label="Footer tagline — second line" value={content.branding.footerTaglineLine2} onChange={v=>updateContent("branding","footerTaglineLine2",v)}/>
        <Field label="Footer establishment text" value={content.branding.footerEstablishment} onChange={v=>updateContent("branding","footerEstablishment",v)}/>
        <Field label="University caption" value={content.branding.universityCaption} onChange={v=>updateContent("branding","universityCaption",v)}/>
      </Section>
      <button disabled={savingSection!==""} className="inline-flex items-center gap-2 rounded-lg bg-[#a52d36] px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{savingSection==="Website branding"?<LoaderCircle size={17} className="animate-spin"/>:<Save size={17}/>}Save branding</button>
    </form>

    {cropFile && <ImageCropper key={`${cropFile.name}-${cropFile.size}`} file={cropFile} defaultRatio="4:3" onCancel={()=>setCropFile(null)} onApply={handleCrop}/>}
  </div>;
}
