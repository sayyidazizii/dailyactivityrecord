"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlignLeft, Calendar, CircleDot, Clock, Globe, ImagePlus, Loader2, Lock, Plus,
  Play, Settings2, Tag, Trash2, X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { COLOR_KEYS, STATUSES, STATUS_KEYS } from "@/lib/categories";
import { PHOTO_BUCKET, type Activity, type ActivityPhoto, type Status } from "@/lib/types";
import { addDays, fmtDateInput, fmtDayLong, fmtDuration, fmtTime } from "@/lib/date";
import { useCategories } from "./CategoriesContext";
import DoneCheckbox from "./DoneCheckbox";
import Lightbox from "../Lightbox";
import {
  IMAGE_MAX_BYTES, MAX_MEDIA as MAX_PHOTOS, MAX_VIDEOS, VIDEO_MAX_BYTES, VIDEO_MAX_SECONDS, fmtBytes, isVideoSrc,
  readVideoDuration,
} from "@/lib/media";

interface ExistingPhoto {
  id: string;
  path: string;
  url: string | null;
}
interface PendingPhoto {
  key: string;
  file: File;
  url: string;
  video: boolean;
}

export interface PanelState {
  activity?: Activity;
  start: Date;
  end: Date;
  /** nilai awal "Posting" untuk aktivitas baru (mis. true dari Beranda) */
  posted?: boolean;
}

export default function ActivityPanel({
  state,
  ownerId,
  editable,
  onClose,
  onChanged,
}: {
  state: PanelState;
  ownerId: string;
  editable: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const existing = state.activity;
  const isNew = !existing;

  const [title, setTitle] = useState(existing?.title ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const { categories, loaded: catsLoaded, view, reload: reloadCategories } = useCategories();
  const [categoryId, setCategoryId] = useState<string | null>(
    existing ? existing.category_id : (categories[0]?.id ?? null),
  );
  const [newCatName, setNewCatName] = useState<string | null>(null);
  const [creatingCat, setCreatingCat] = useState(false);

  // Aktivitas baru: pilih kategori pertama begitu daftar kategori selesai dimuat
  useEffect(() => {
    if (isNew && catsLoaded && categoryId === null && categories[0]) setCategoryId(categories[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catsLoaded]);
  const [status, setStatus] = useState<Status>(existing?.status ?? "planned");
  const [isPosted, setIsPosted] = useState<boolean>(existing?.is_posted ?? state.posted ?? false);
  const [date, setDate] = useState(fmtDateInput(state.start));
  const [startTime, setStartTime] = useState(fmtTime(state.start));
  const [endTime, setEndTime] = useState(fmtTime(state.end));

  const [photos, setPhotos] = useState<ExistingPhoto[]>([]);
  const [photosLoading, setPhotosLoading] = useState(!isNew);
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);

  // Muat foto yang sudah ada
  useEffect(() => {
    if (!existing) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("activity_photos")
        .select("*")
        .eq("activity_id", existing.id)
        .order("created_at");
      const rows = (data ?? []) as ActivityPhoto[];
      let urls: (string | null)[] = rows.map(() => null);
      if (rows.length) {
        const { data: signed } = await supabase.storage
          .from(PHOTO_BUCKET)
          .createSignedUrls(rows.map((r) => r.path), 60 * 60);
        urls = rows.map((r) => signed?.find((s) => s.path === r.path)?.signedUrl ?? null);
      }
      if (!cancelled) {
        setPhotos(rows.map((r, i) => ({ id: r.id, path: r.path, url: urls[i] })));
        setPhotosLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [existing, supabase]);

  // Fokus judul untuk aktivitas baru
  useEffect(() => {
    if (isNew && editable) titleRef.current?.focus();
  }, [isNew, editable]);

  // Bebaskan object URL
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  useEffect(() => () => pendingRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  // Tutup dengan Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (lightbox !== null) setLightbox(null);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, onClose]);

  const startDate = new Date(`${date}T${startTime}`);
  let endDate = new Date(`${date}T${endTime}`);
  const crossesMidnight = !isNaN(endDate.getTime()) && endDate <= startDate;
  if (crossesMidnight) endDate = addDays(endDate, 1);
  const validTime = !isNaN(startDate.getTime()) && !isNaN(endDate.getTime()) && endDate > startDate;

  const gallery = [
    ...photos.filter((p) => p.url).map((p) => p.url as string),
    ...pending.map((p) => p.url),
  ];

  // blob: URL tidak punya ekstensi, jadi jenis media pending dicatat terpisah
  const pendingVideoUrls = new Set(pending.filter((p) => p.video).map((p) => p.url));
  const isGalleryVideo = (src: string) => pendingVideoUrls.has(src) || isVideoSrc(src);
  const videoCount = photos.filter((p) => isVideoSrc(p.path)).length + pending.filter((p) => p.video).length;

  async function addFiles(list: FileList | File[]) {
    setError(null);
    const files = Array.from(list);
    let room = MAX_PHOTOS - photos.length - pending.length;
    let videoRoom = MAX_VIDEOS - videoCount;
    const accepted: PendingPhoto[] = [];
    const problems: string[] = [];
    for (const f of files) {
      const video = f.type.startsWith("video/");
      if (!video && !f.type.startsWith("image/")) {
        problems.push(`"${f.name}" bukan foto atau video.`);
        continue;
      }
      if (room <= 0) {
        problems.push(`Maksimal ${MAX_PHOTOS} foto/video per aktivitas.`);
        break;
      }
      if (video) {
        if (videoRoom <= 0) {
          problems.push(`Maksimal ${MAX_VIDEOS} video per aktivitas.`);
          continue;
        }
        if (f.size > VIDEO_MAX_BYTES) {
          problems.push(`Video "${f.name}" ${fmtBytes(f.size)}, maksimal ${fmtBytes(VIDEO_MAX_BYTES)}.`);
          continue;
        }
        const dur = await readVideoDuration(f);
        if (dur !== null && dur > VIDEO_MAX_SECONDS + 1) {
          problems.push(`Video "${f.name}" ${Math.round(dur)} detik, maksimal ${VIDEO_MAX_SECONDS / 60} menit.`);
          continue;
        }
        videoRoom--;
      } else if (f.size > IMAGE_MAX_BYTES) {
        problems.push(`Foto "${f.name}" ${fmtBytes(f.size)}, maksimal ${fmtBytes(IMAGE_MAX_BYTES)}.`);
        continue;
      }
      room--;
      accepted.push({ key: crypto.randomUUID(), file: f, url: URL.createObjectURL(f), video });
    }
    if (problems.length) setError(problems.join(" "));
    if (accepted.length) setPending((p) => [...p, ...accepted]);
  }

  function removePending(key: string) {
    setPending((list) => {
      const item = list.find((p) => p.key === key);
      if (item) URL.revokeObjectURL(item.url);
      return list.filter((p) => p.key !== key);
    });
  }

  async function removeExisting(photo: ExistingPhoto) {
    if (!confirm(isVideoSrc(photo.path) ? "Hapus video ini?" : "Hapus foto ini?")) return;
    const { error: e1 } = await supabase.storage.from(PHOTO_BUCKET).remove([photo.path]);
    const { error: e2 } = await supabase.from("activity_photos").delete().eq("id", photo.id);
    if (e1 || e2) return setError((e1 ?? e2)!.message);
    setPhotos((list) => list.filter((p) => p.id !== photo.id));
    onChanged();
  }

  // Centang "sudah dilakukan": aktivitas yang sudah ada langsung disimpan
  const [toggling, setToggling] = useState(false);
  async function toggleDone() {
    const next: Status = status === "done" ? "planned" : "done";
    setStatus(next);
    if (!existing) return;
    setToggling(true);
    const { error } = await supabase.from("activities").update({ status: next }).eq("id", existing.id);
    setToggling(false);
    if (error) {
      setStatus(status);
      setError(error.message);
      return;
    }
    onChanged();
  }

  async function createCategory() {
    const name = (newCatName ?? "").trim();
    if (!name) return;
    setCreatingCat(true);
    setError(null);
    const { data, error } = await supabase
      .from("categories")
      .insert({
        user_id: ownerId,
        name,
        emoji: "📌",
        color: COLOR_KEYS[(categories.length + 5) % COLOR_KEYS.length],
        position: categories.length,
      })
      .select("id")
      .single();
    setCreatingCat(false);
    if (error) {
      setError(error.code === "23505" ? `Kategori "${name}" sudah ada.` : error.message);
      return;
    }
    await reloadCategories();
    setCategoryId(data.id as string);
    setNewCatName(null);
  }

  async function save() {
    if (!title.trim()) {
      setError("Judul aktivitas wajib diisi.");
      titleRef.current?.focus();
      return;
    }
    if (!validTime) return setError("Waktu tidak valid.");
    setSaving(true);
    setError(null);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        category_id: categoryId,
        status,
        is_posted: isPosted,
        start_at: startDate.toISOString(),
        end_at: endDate.toISOString(),
      };
      let id = existing?.id;
      if (id) {
        const { error } = await supabase.from("activities").update(payload).eq("id", id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("activities")
          .insert({ ...payload, user_id: ownerId })
          .select("id")
          .single();
        if (error) throw error;
        id = data.id as string;
      }

      for (const p of pending) {
        const fallback = p.video ? "mp4" : "jpg";
        let ext = (p.file.name.split(".").pop() || fallback).toLowerCase().replace(/[^a-z0-9]/g, "") || fallback;
        if (p.video && !["mp4", "webm", "mov", "m4v"].includes(ext)) ext = fallback;
        const path = `${ownerId}/${id}/${crypto.randomUUID()}.${ext}`;
        const up = await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(path, p.file, { contentType: p.file.type, upsert: false });
        if (up.error) throw up.error;
        const { error } = await supabase.from("activity_photos").insert({ activity_id: id, user_id: ownerId, path });
        if (error) throw error;
      }

      onChanged();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!existing || !confirm("Hapus aktivitas ini beserta fotonya?")) return;
    setDeleting(true);
    const { data } = await supabase.from("activity_photos").select("path").eq("activity_id", existing.id);
    const paths = (data ?? []).map((r: { path: string }) => r.path);
    if (paths.length) await supabase.storage.from(PHOTO_BUCKET).remove(paths);
    const { error } = await supabase.from("activities").delete().eq("id", existing.id);
    setDeleting(false);
    if (error) return setError(error.message);
    onChanged();
    onClose();
  }

  const cat = view(categoryId);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end md:items-stretch">
      <div className="animate-fade-in absolute inset-0 bg-black/25" onClick={onClose} />

      <aside className="animate-sheet-up md:animate-slide-in relative flex h-[94dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-pop md:h-full md:max-w-[560px] md:rounded-none">
        {/* pegangan bottom sheet (HP) */}
        <div className="flex justify-center pt-2 md:hidden" aria-hidden>
          <span className="h-1 w-10 rounded-full bg-black/15" />
        </div>
        {/* Bar atas */}
        <div className="flex h-12 shrink-0 items-center gap-1 border-b border-line px-3">
          <button className="icon-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
          <span className="text-sm text-stone">{isNew ? "Aktivitas baru" : editable ? "Detail aktivitas" : "Detail (hanya lihat)"}</span>
          {editable && !isNew && (
            <button className="btn btn-danger ml-auto px-2.5" onClick={remove} disabled={deleting}>
              {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} Hapus
            </button>
          )}
        </div>

        <div className="scroll-thin flex-1 overflow-y-auto">
          {/* Cover warna kategori */}
          <div className="h-16" style={{ background: cat.bg }} />
          <div className="px-4 pb-8 sm:px-6 md:px-10">
            <div
              className="-mt-7 flex h-14 w-14 items-center justify-center rounded-xl border border-line bg-white text-3xl"
              aria-hidden
            >
              {cat.emoji}
            </div>

            {/* Judul ala halaman Notion + centang "sudah dilakukan" */}
            {editable ? (
              <div className="mt-3 flex items-start gap-3">
                <div className="pt-[9px]">
                  <DoneCheckbox done={status === "done"} onToggle={toggleDone} size={24} color={cat.color} />
                </div>
              <textarea
                ref={titleRef}
                value={title}
                rows={1}
                maxLength={200}
                onChange={(e) => setTitle(e.target.value.replace(/\n/g, ""))}
                placeholder="Tanpa judul"
                className={`min-w-0 flex-1 resize-none bg-transparent text-[26px] leading-tight font-bold tracking-[-0.03em] outline-none placeholder:text-black/20 [field-sizing:content] sm:text-[30px] ${
                  status === "done" ? "text-black/45 line-through decoration-2" : ""
                }`}
              />
              </div>
            ) : (
              <h2 className={`mt-3 text-[26px] leading-tight font-bold tracking-[-0.03em] sm:text-[30px] ${status === "done" ? "text-black/45 line-through decoration-2" : ""}`}>
                {status === "done" && <span className="mr-2 align-middle text-[18px] font-semibold text-[#17603f] no-underline">✓</span>}
                {title}
              </h2>
            )}
            {editable && (
              <p className="mt-1 ml-9 text-[13px] text-stone">
                {toggling
                  ? "Menyimpan…"
                  : status === "done"
                    ? "✓ Sudah dilakukan" + (existing ? " · tersimpan" : "")
                    : "Centang jika aktivitas ini sudah dilakukan"}
              </p>
            )}

            {/* Properti */}
            <div className="mt-5 space-y-1">
              <PropRow icon={<Tag size={15} />} label="Kategori">
                {!editable ? (
                  <span className="pill" style={{ background: cat.bg, color: cat.text }}>
                    {cat.emoji} {cat.name}
                  </span>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {categories.map((c) => {
                      const v = view(c.id);
                      const active = c.id === categoryId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setCategoryId(active ? null : c.id)}
                          title={active ? "Klik lagi untuk mengosongkan" : undefined}
                          className="pill transition-all duration-200"
                          style={{
                            background: active ? v.bg : "transparent",
                            color: active ? v.text : "rgb(0 0 0 / 0.55)",
                            boxShadow: active ? `inset 0 0 0 1px ${v.color}55` : "inset 0 0 0 1px rgb(0 0 0 / 0.1)",
                          }}
                        >
                          {v.emoji} {v.name}
                        </button>
                      );
                    })}

                    {newCatName === null ? (
                      <button
                        type="button"
                        onClick={() => setNewCatName("")}
                        className="pill text-black/50 transition-colors duration-200 hover:bg-hover hover:text-ink"
                        style={{ boxShadow: "inset 0 0 0 1px rgb(0 0 0 / 0.14)", borderStyle: "dashed" }}
                      >
                        <Plus size={12} /> Baru
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <input
                          autoFocus
                          value={newCatName}
                          maxLength={40}
                          placeholder="Nama kategori"
                          onChange={(e) => setNewCatName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              createCategory();
                            } else if (e.key === "Escape") {
                              e.preventDefault();
                              setNewCatName(null);
                            }
                          }}
                          className="input h-7 w-36 py-0 text-xs"
                        />
                        <button
                          type="button"
                          onClick={createCategory}
                          disabled={creatingCat || !newCatName.trim()}
                          className="btn btn-ghost-blue h-7 px-2.5 py-0 text-xs"
                        >
                          {creatingCat ? <Loader2 size={12} className="animate-spin" /> : "Tambah"}
                        </button>
                        <button type="button" className="icon-btn h-7 w-7" onClick={() => setNewCatName(null)} aria-label="Batal">
                          <X size={14} />
                        </button>
                      </span>
                    )}

                    <Link
                      href="/settings#kategori"
                      className="pill text-black/45 transition-colors duration-200 hover:text-ink"
                      title="Ubah nama, emoji, warna, urutan"
                    >
                      <Settings2 size={12} /> Kelola
                    </Link>
                  </div>
                )}
              </PropRow>

              <PropRow icon={<CircleDot size={15} />} label="Status">
                <div className="flex flex-wrap gap-1.5">
                  {(editable ? STATUS_KEYS : [status]).map((k) => {
                    const s = STATUSES[k];
                    const active = k === status;
                    return (
                      <button
                        key={k}
                        type="button"
                        disabled={!editable}
                        onClick={() => setStatus(k)}
                        className="pill transition-all duration-200 disabled:cursor-default"
                        style={{
                          background: active ? s.bg : "transparent",
                          color: active ? s.color : "rgb(0 0 0 / 0.55)",
                          boxShadow: active ? "none" : "inset 0 0 0 1px rgb(0 0 0 / 0.1)",
                        }}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </PropRow>

              {editable && (
                <PropRow icon={isPosted ? <Globe size={15} /> : <Lock size={15} />} label="Visibilitas">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { v: false, label: "Hanya saya", icon: <Lock size={12} />, bg: "#efeeec", fg: "#4f4b47" },
                      { v: true, label: "Posting", icon: <Globe size={12} />, bg: "#e6f3fe", fg: "#0075de" },
                    ].map((o) => {
                      const active = isPosted === o.v;
                      return (
                        <button
                          key={o.label}
                          type="button"
                          onClick={() => setIsPosted(o.v)}
                          className="pill transition-all duration-200"
                          style={{
                            background: active ? o.bg : "transparent",
                            color: active ? o.fg : "rgb(0 0 0 / 0.55)",
                            boxShadow: active ? "none" : "inset 0 0 0 1px rgb(0 0 0 / 0.1)",
                          }}
                        >
                          {o.icon} {o.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1 text-xs text-stone">
                    {isPosted
                      ? "Tampil di Beranda & profilmu. Orang lain bisa melihatnya jika profilmu publik."
                      : "Hanya tersimpan di kalendermu. Tidak terlihat oleh siapa pun selain kamu."}
                  </p>
                </PropRow>
              )}

              <PropRow icon={<Calendar size={15} />} label="Tanggal">
                {editable ? (
                  <input type="date" className="input max-w-[200px] py-1" value={date} onChange={(e) => setDate(e.target.value)} />
                ) : (
                  <span className="text-sm">{fmtDayLong(startDate)}</span>
                )}
              </PropRow>

              <PropRow icon={<Clock size={15} />} label="Waktu">
                {editable ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input type="time" className="input w-[118px] py-1" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                    <span className="text-stone">–</span>
                    <input type="time" className="input w-[118px] py-1" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                    {validTime && (
                      <span className="text-xs text-stone">
                        {fmtDuration(endDate.getTime() - startDate.getTime())}
                        {crossesMidnight && " · sampai besok"}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="text-sm tabular-nums">
                    {fmtTime(startDate)} – {fmtTime(endDate)}{" "}
                    <span className="text-stone">· {fmtDuration(endDate.getTime() - startDate.getTime())}</span>
                  </span>
                )}
              </PropRow>
            </div>

            <hr className="my-5 border-line" />

            {/* Catatan */}
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-graphite">
              <AlignLeft size={15} /> Catatan
            </div>
            {editable ? (
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tulis detail, target, atau hasil aktivitas ini…"
                rows={4}
                className="input min-h-[100px] resize-y font-serif text-[16px] leading-relaxed"
              />
            ) : (
              <p className="font-serif text-[16px] leading-relaxed whitespace-pre-wrap text-charcoal">
                {description || <span className="font-sans text-sm text-black/40">Tidak ada catatan.</span>}
              </p>
            )}

            {/* Foto */}
            <div className="mt-6 mb-2 flex items-center gap-2 text-sm font-medium text-graphite">
              <ImagePlus size={15} /> Foto & video
              <span className="font-normal text-stone">
                ({photos.length + pending.length}
                {editable ? `/${MAX_PHOTOS}` : ""}) · opsional
              </span>
            </div>

            {photosLoading ? (
              <div className="flex items-center gap-2 py-4 text-sm text-stone">
                <Loader2 size={15} className="animate-spin" /> Memuat media…
              </div>
            ) : (
              <div
                className={`grid grid-cols-3 gap-2 rounded-lg transition-colors duration-200 ${dragOver ? "bg-skytint" : ""}`}
                onDragOver={(e) => {
                  if (!editable) return;
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  if (!editable) return;
                  e.preventDefault();
                  setDragOver(false);
                  addFiles(e.dataTransfer.files);
                }}
              >
                {photos.map((p) => (
                  <Thumb
                    key={p.id}
                    url={p.url}
                    video={isVideoSrc(p.path)}
                    onOpen={() => p.url && setLightbox(gallery.indexOf(p.url))}
                    onRemove={editable ? () => removeExisting(p) : undefined}
                  />
                ))}
                {pending.map((p) => (
                  <Thumb
                    key={p.key}
                    url={p.url}
                    video={p.video}
                    badge="Baru"
                    onOpen={() => setLightbox(gallery.indexOf(p.url))}
                    onRemove={() => removePending(p.key)}
                  />
                ))}
                {editable && photos.length + pending.length < MAX_PHOTOS && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line-strong text-xs text-stone transition-colors duration-200 hover:border-notion hover:bg-skytint hover:text-notion"
                  >
                    <ImagePlus size={20} />
                    Foto / video
                  </button>
                )}
                {!editable && photos.length === 0 && (
                  <p className="col-span-3 text-sm text-black/40">Tidak ada foto atau video.</p>
                )}
              </div>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/mp4,video/webm,video/quicktime"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
            {editable && (
              <p className="mt-2 text-xs text-stone">
                Bisa pilih beberapa sekaligus atau seret ke sini. Foto maks {fmtBytes(IMAGE_MAX_BYTES)}; video maks{" "}
                {fmtBytes(VIDEO_MAX_BYTES)}, {VIDEO_MAX_SECONDS / 60} menit, {MAX_VIDEOS} video per aktivitas. Boleh dikosongkan.
              </p>
            )}

            {error && <p className="mt-4 rounded-md bg-[#fde5e1] px-3 py-2 text-sm text-vermillion">{error}</p>}
          </div>
        </div>

        {editable && (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
            <button className="btn btn-ghost" onClick={onClose}>Batal</button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>
              {saving && <Loader2 size={15} className="animate-spin" />}
              {saving && pending.length ? "Mengunggah…" : isNew ? "Simpan aktivitas" : "Simpan perubahan"}
            </button>
          </div>
        )}
      </aside>

      {lightbox !== null && gallery[lightbox] && (
        <Lightbox
          images={gallery}
          index={lightbox}
          onIndex={setLightbox}
          onClose={() => setLightbox(null)}
          isVideo={isGalleryVideo}
        />
      )}
    </div>
  );
}

function PropRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-9 items-start gap-2 py-1">
      <div className="flex w-[92px] shrink-0 items-center gap-2 pt-1 text-sm text-stone sm:w-[110px]">
        {icon}
        {label}
      </div>
      <div className="min-w-0 flex-1 pt-0.5">{children}</div>
    </div>
  );
}

function Thumb({
  url,
  video,
  badge,
  onOpen,
  onRemove,
}: {
  url: string | null;
  video?: boolean;
  badge?: string;
  onOpen: () => void;
  onRemove?: () => void;
}) {
  return (
    <div className="group relative aspect-square overflow-hidden rounded-lg border border-line bg-canvas">
      {url ? (
        <button type="button" onClick={onOpen} className="h-full w-full">
          {video ? (
            <>
              <video src={`${url}#t=0.1`} muted playsInline preload="metadata" className="h-full w-full bg-black object-cover" />
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white">
                  <Play size={15} fill="currentColor" className="ml-0.5" />
                </span>
              </span>
            </>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]" />
          )}
        </button>
      ) : (
        <div className="flex h-full items-center justify-center text-xs text-stone">Tidak tersedia</div>
      )}
      {badge && (
        <span className="absolute bottom-1.5 left-1.5 rounded-full bg-notion px-2 text-[10px] font-semibold text-white">{badge}</span>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={video ? "Hapus video" : "Hapus foto"}
          className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus:opacity-100 max-md:opacity-100"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
