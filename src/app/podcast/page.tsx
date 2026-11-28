"use client";
import { useEffect, useState } from "react";
import { upload } from "@vercel/blob/client";
import { Mic, Plus, Trash2, Send, X, Image as ImageIcon, Link as LinkIcon } from "lucide-react";
import { renderRich } from "@/lib/sanitize";

type Pod = { id: number; num: number; title: string; description: string | null; audioUrl: string; createdAt: string };

const EXT: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav", ogg: "audio/ogg", aac: "audio/aac", opus: "audio/ogg", flac: "audio/flac", webm: "audio/webm" };

export default function PodcastPage() {
  const [items, setItems] = useState<Pod[] | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [form, setForm] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [share, setShare] = useState(true);
  const [episode, setEpisode] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [links, setLinks] = useState<{ url: string; label: string }[]>([]);
  const [showLink, setShowLink] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkLabel, setLinkLabel] = useState("");
  const [imgBusy, setImgBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [toast, setToast] = useState("");
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2800); };

  const load = async () => {
    try { const r = await fetch("/api/podcast"); const d = await r.json(); setItems(Array.isArray(d) ? d : []); } catch { setItems([]); }
  };
  useEffect(() => {
    try { setIsAdmin(JSON.parse(localStorage.getItem("user") || "{}").role === "admin"); } catch {}
    load();
  }, []);

  const addImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) { setErr("Scegli un file immagine (jpg, png, webp, gif)."); return; }
    setErr(""); setImgBusy(true);
    try {
      const blob = await upload(f.name.replace(/[^\w.\-]+/g, "_"), f, { access: "public", handleUploadUrl: "/api/upload", contentType: f.type });
      setImages(a => [...a, blob.url]);
    } catch (e: any) { setErr(e?.message ? `Immagine non caricata: ${String(e.message).slice(0, 100)}` : "Immagine non caricata. Riprova."); }
    setImgBusy(false);
  };

  const addLink = () => {
    let u = linkUrl.trim();
    if (!u) return;
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    setLinks(l => [...l, { url: u, label: linkLabel.trim() || u }]);
    setLinkUrl(""); setLinkLabel(""); setShowLink(false);
  };

  const save = async () => {
    setErr("");
    if (title.trim().length < 2) { setErr("Scrivi un titolo."); return; }
    if (!file) { setErr("Scegli un file audio."); return; }
    const type = file.type || EXT[(file.name.split(".").pop() || "").toLowerCase()] || "";
    if (!type.startsWith("audio/")) { setErr("Il file deve essere un audio (mp3, m4a, wav…)."); return; }
    if (file.size > 500 * 1024 * 1024) { setErr("Il file supera i 500 MB."); return; }
    setProgress(0);
    try {
      const blob = await upload(file.name.replace(/[^\w.\-]+/g, "_"), file, { access: "public", handleUploadUrl: "/api/upload", multipart: true, contentType: type, onUploadProgress: ({ percentage }) => setProgress(Math.round(percentage)) });
      const r = await fetch("/api/podcast", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, episode: episode.trim() ? Number(episode) : undefined, description: [desc.trim(), ...images.map(u => `<img src="${u}">`), ...links.map(l => `<a href="${l.url}">${l.label.replace(/[<>"]/g, "")}</a>`)].filter(Boolean).join("\n"), url: blob.url, share }) });
      if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.error || "Errore"); }
      setTitle(""); setDesc(""); setFile(null); setImages([]); setLinks([]); setEpisode(""); setForm(false);
      say(share ? "Podcast pubblicato e condiviso nella community" : "Podcast pubblicato");
      load();
    } catch (e: any) {
      setErr(e?.message || "Caricamento non riuscito. Riprova.");
    }
    setProgress(null);
  };

  const remove = async (p: Pod) => {
    if (!confirm(`Eliminare "${p.title}"?`)) return;
    const r = await fetch(`/api/podcast?id=${p.id}`, { method: "DELETE" });
    if (r.ok) { say("Podcast eliminato"); load(); } else say("Non riesco a eliminarlo");
  };

  const shareToCommunity = async (p: Pod) => {
    const r = await fetch("/api/podcast", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id }) });
    say(r.ok ? "Condiviso nella community" : "Non riesco a condividerlo");
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-extrabold flex items-center gap-2"><Mic className="w-6 h-6 text-wine" />Podcast</h1>
          <p className="mt-1 text-sm text-navy/70 max-w-xl">Ascolta i podcast di Self Publishing Italia: scrittura, pubblicazione e promozione dei libri.</p>
        </div>
        {isAdmin && <button onClick={() => setForm(f => !f)} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-wine text-white font-semibold hover:brightness-110">{form ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}{form ? "Chiudi" : "Carica un podcast"}</button>}
      </div>

      {isAdmin && form && (
        <div className="mt-5 bg-white border border-line rounded-2xl p-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
            <input value={title} onChange={e => setTitle(e.target.value)} maxLength={150} placeholder="Titolo" aria-label="Titolo" className="w-full border border-line rounded-xl px-3 py-2" />
            <input value={episode} onChange={e => setEpisode(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" placeholder="N. puntata" aria-label="Numero della puntata (facoltativo: se vuoto è il successivo)" className="w-full border border-line rounded-xl px-3 py-2" />
          </div>
          <textarea value={desc} onChange={e => setDesc(e.target.value)} rows={3} maxLength={3000} placeholder="Descrizione (facoltativa)" aria-label="Descrizione" className="w-full border border-line rounded-xl px-3 py-2" />
          <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-wine hover:underline"><ImageIcon className="w-4 h-4" />{imgBusy ? "Carico…" : "Aggiungi immagine"}<input type="file" accept="image/*" onChange={addImage} disabled={imgBusy} className="hidden" /></label>
            <button type="button" onClick={() => setShowLink(v => !v)} className="inline-flex items-center gap-1.5 text-wine hover:underline"><LinkIcon className="w-4 h-4" />Aggiungi link</button>
          </div>
          {showLink && (
            <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <input value={linkUrl} onChange={e => setLinkUrl(e.target.value)} placeholder="Indirizzo (https://…)" aria-label="Indirizzo del link" className="border border-line rounded-xl px-3 py-2" />
              <input value={linkLabel} onChange={e => setLinkLabel(e.target.value)} maxLength={80} placeholder="Testo del link (facoltativo)" aria-label="Testo del link" className="border border-line rounded-xl px-3 py-2" />
              <button type="button" onClick={addLink} className="px-4 py-2 rounded-xl bg-ivory2 font-semibold hover:bg-line">Aggiungi</button>
            </div>
          )}
          {(images.length > 0 || links.length > 0) && (
            <div className="flex flex-wrap gap-2">
              {images.map((u, i) => (
                <div key={u} className="relative"><img src={u} alt="Immagine aggiunta" className="h-16 w-16 object-cover rounded-lg border border-line" /><button type="button" onClick={() => setImages(a => a.filter((_, j) => j !== i))} aria-label="Togli immagine" className="absolute -top-1.5 -right-1.5 bg-navy text-white rounded-full p-0.5"><X className="w-3 h-3" /></button></div>
              ))}
              {links.map((l, i) => (
                <span key={l.url + i} className="inline-flex items-center gap-1.5 bg-ivory2 rounded-full pl-3 pr-1.5 py-1 text-sm"><LinkIcon className="w-3.5 h-3.5" />{l.label}<button type="button" onClick={() => setLinks(a => a.filter((_, j) => j !== i))} aria-label="Togli link" className="p-0.5"><X className="w-3.5 h-3.5" /></button></span>
              ))}
            </div>
          )}
          <input type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac" onChange={e => setFile(e.target.files?.[0] || null)} aria-label="File audio" className="block w-full text-sm" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={share} onChange={e => setShare(e.target.checked)} />Condividilo anche con un post nella community</label>
          {progress !== null && <div role="status" className="h-2 rounded-full bg-ivory2 overflow-hidden"><div className="h-full bg-wine transition-all" style={{ width: `${progress}%` }} /></div>}
          {err && <p className="text-sm text-red-600">{err}</p>}
          <button onClick={save} disabled={progress !== null} className="px-5 py-2 rounded-xl bg-wine text-white font-semibold disabled:opacity-60">{progress !== null ? `Carico… ${progress}%` : "Pubblica"}</button>
        </div>
      )}

      <div className="mt-6 space-y-4">
        {items === null && <p className="text-navy/60">Carico…</p>}
        {items && items.length === 0 && <div className="bg-ivory2 rounded-2xl p-8 text-center">I primi podcast arrivano presto.</div>}
        {items?.map(p => (
          <article key={p.id} className="bg-white border border-line rounded-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-wine">Puntata {p.num}</div>
                <h2 className="font-bold text-navy">{p.title}</h2>
                <div className="text-xs text-navy/60">{new Date(p.createdAt).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })}</div>
              </div>
              {isAdmin && (
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => shareToCommunity(p)} aria-label="Condividi nella community" title="Condividi nella community" className="p-2 rounded-lg hover:bg-ivory2"><Send className="w-4 h-4 text-wine" /></button>
                  <button onClick={() => remove(p)} aria-label="Elimina" title="Elimina" className="p-2 rounded-lg hover:bg-red-50"><Trash2 className="w-4 h-4 text-red-600" /></button>
                </div>
              )}
            </div>
            {p.description && <div className="mt-2 text-sm text-navy/80 whitespace-pre-wrap [&_img]:max-h-80 [&_img]:rounded-xl" dangerouslySetInnerHTML={{ __html: renderRich(p.description) }} />}
            <audio src={p.audioUrl} controls preload="metadata" className="mt-3 w-full" />
          </article>
        ))}
      </div>
      {toast && <div role="status" className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] bg-navy text-white px-5 py-3 rounded-full shadow-xl font-semibold text-sm">{toast}</div>}
    </div>
  );
}
