import { useEffect, useState, useCallback, useMemo } from 'react';
import { gallery as galleryApi, skills as skillsApi } from '../../services';
import PublicLayout from '../../components/layouts/PublicLayout';
import Modal from '../../components/common/Modal';
import AuditoriumStage from '../../components/gallery/AuditoriumStage';
import GalleryAlbumCard from '../../components/gallery/GalleryAlbumCard';
import { SKILL_AREAS_DISPLAY_ORDER } from '../../config/skillsTaxonomy';
import { useNavigate } from 'react-router-dom';
import { Image, Video, Play, ExternalLink, Search, ChevronLeft, ChevronRight, ArrowLeft, Inbox } from 'lucide-react';
import './GalleryPage.css';

/* ── media helpers ── */
const isDataImage = (u) => u?.startsWith('data:image/');
const isDataVideo = (u) => u?.startsWith('data:video/');
const isHttpImage = (u) => /\.(jpe?g|png|webp|gif)(\?|$)/i.test(u || '');
const isHttpVideo = (u) => /\.(mp4|webm|mov|mkv)(\?|$)/i.test(u || '');
const isImage = (u) => isDataImage(u) || isHttpImage(u);
const isDirectVideo = (u) => isDataVideo(u) || isHttpVideo(u);
const YT_REGEX = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/;
const VIMEO_ID_REGEX = /vimeo\.com\/(\d+)/;

function videoKind(url) {
  if (!url) return 'none';
  const t = url.trim();
  if (t.match(YT_REGEX)) return 'youtube';
  if (t.match(VIMEO_ID_REGEX)) return 'vimeo';
  if (isDirectVideo(t)) return 'direct';
  return 'none';
}

function embedUrl(url) {
  if (!url) return '';
  const t = url.trim();
  const yt = t.match(YT_REGEX);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const v = t.match(VIMEO_ID_REGEX);
  if (v) return `https://player.vimeo.com/video/${v[1]}`;
  return t;
}

function youtubeId(url) { const m = (url || '').trim().match(YT_REGEX); return m ? m[1] : ''; }
function youtubeThumb(id) { return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : ''; }

function resolveMedia(item) {
  const external = (item.externalUrl || '').trim();
  const file = item.fileUrl || '';
  const isVideoType = item.type === 'video';
  const source = isVideoType ? (external || file) : (file || external);
  const kind = videoKind(source);
  const embed = kind === 'youtube' || kind === 'vimeo' ? embedUrl(source) : '';
  const directVideo = kind === 'direct' ? source : '';
  const imageSrc = isImage(source) ? source : (isImage(file) ? file : '');
  const hasEmbed = kind === 'youtube' || kind === 'vimeo';
  const hasDirect = kind === 'direct';
  const hasImage = !!imageSrc;
  const hasPlayableVideo = hasEmbed || hasDirect;
  const ytThumb = kind === 'youtube' ? youtubeThumb(youtubeId(source)) : '';
  const thumb = item.thumbnailUrl || ytThumb || '';
  return { source, kind, embed, directVideo, imageSrc, thumb, isVideoType, hasEmbed, hasDirect, hasImage, hasPlayableVideo };
}

function WatchLink({ kind, href }) {
  if (!href || (kind !== 'youtube' && kind !== 'vimeo')) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#082B68] hover:underline">
      <ExternalLink size={12} /> {kind === 'youtube' ? 'Watch on YouTube' : 'Watch on Vimeo'}
    </a>
  );
}

const normalizeAreaName = (name) =>
  String(name || '')
    .replace(/\s+/g, ' ')
    .replace(/\s*\(\s*/g, ' (')
    .replace(/\s*\)/g, ')')
    .trim()
    .toLowerCase();

/* ══════════════════════════════════════════════════
   MAIN PAGE
   ══════════════════════════════════════════════════ */
export default function GalleryPage() {
  const navigate = useNavigate();

  const [albums, setAlbums] = useState([]);
  const [skillAreas, setSkillAreas] = useState([]);
  const [itemsByAlbum, setItemsByAlbum] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [query, setQuery] = useState('');
  const [skillFilter, setSkillFilter] = useState('all');
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [a, s] = await Promise.all([galleryApi.listAlbums(), skillsApi.listAreas()]);
        const albumList = a.data.data || [];
        if (cancelled) return;
        setAlbums(albumList);
        setSkillAreas(s.data.data || []);
        const entries = await Promise.all(
          albumList.map((al) => galleryApi.listItems(al._id).then((r) => [al._id, r.data.data || []]).catch(() => [al._id, []]))
        );
        if (!cancelled) setItemsByAlbum(Object.fromEntries(entries));
      } catch { /* keep empty */ } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const orderedSkillAreas = useMemo(() => {
    return skillAreas.slice().sort((a, b) => {
      const aNorm = normalizeAreaName(a.name);
      const bNorm = normalizeAreaName(b.name);
      const ai = SKILL_AREAS_DISPLAY_ORDER.findIndex((n) => normalizeAreaName(n) === aNorm);
      const bi = SKILL_AREAS_DISPLAY_ORDER.findIndex((n) => normalizeAreaName(n) === bNorm);
      return (ai === -1 ? SKILL_AREAS_DISPLAY_ORDER.length : ai) - (bi === -1 ? SKILL_AREAS_DISPLAY_ORDER.length : bi);
    });
  }, [skillAreas]);

  const areaName = useCallback((id) => skillAreas.find((a) => a._id === id)?.name || '', [skillAreas]);

  const filteredAlbums = useMemo(() => {
    const q = query.trim().toLowerCase();
    return albums.filter((al) => {
      const matchSkill = skillFilter === 'all' || al.skillArea === skillFilter;
      const matchQ = !q || (al.title || '').toLowerCase().includes(q) || (al.description || '').toLowerCase().includes(q);
      return matchSkill && matchQ;
    });
  }, [albums, skillFilter, query]);

  const albumItems = useMemo(() => selectedAlbum ? (itemsByAlbum[selectedAlbum._id] || []) : [], [selectedAlbum, itemsByAlbum]);
  const albumReady = selectedAlbum ? itemsByAlbum[selectedAlbum._id] !== undefined : true;
  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return albumItems;
    return albumItems.filter((it) => (it.title || '').toLowerCase().includes(q) || (it.caption || '').toLowerCase().includes(q));
  }, [albumItems, query]);

  const openAlbum = (album) => { setSelectedAlbum(album); setQuery(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const closeAlbum = () => { setSelectedAlbum(null); setQuery(''); };
  const openLightbox = (list, index) => setLightbox({ list, index });
  const closeLightbox = () => setLightbox(null);
  const step = useCallback((dir) => {
    setLightbox((lb) => { if (!lb) return lb; const n = lb.list.length; return { ...lb, index: (lb.index + dir + n) % n }; });
  }, []);

  useEffect(() => {
    if (!lightbox) return undefined;
    const onKey = (e) => {
      if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'Escape') setLightbox(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, step]);

  const lightboxItem = lightbox ? lightbox.list[lightbox.index] : null;
  const lightboxMedia = lightboxItem ? resolveMedia(lightboxItem) : null;
  const lightboxCount = lightbox ? lightbox.list.length : 0;

  return (
    <PublicLayout>
      <AuditoriumStage>
        {/* Selected Album Header (shown only inside an opened album) */}
        {selectedAlbum && (
          <header className="gal-album-hero">
            <div>
              <h1 className="gal-album-title">{selectedAlbum.title}</h1>
              {selectedAlbum.description && (
                <p className="gal-subtitle">{selectedAlbum.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={closeAlbum}
              className="gal-back-btn"
            >
              <ArrowLeft size={15} className="gal-back-btn__icon" />
              <span>Back to Albums</span>
            </button>
          </header>
        )}

        {/* Search + Back to Class Selection + Category Filters */}
        <div className="gal-controls">
          <div className="gal-top-bar">
            <div className="gal-search-row">
              <svg viewBox="0 0 24 30" className="gal-search-burst" aria-hidden="true">
                <path d="M18,7 L6,2 M16,15 L3,15 M18,23 L6,28" stroke="#FFC629" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
              <div className="gal-search">
                <Search className="gal-search__icon" size={18} aria-hidden="true" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={selectedAlbum ? 'Search items...' : 'Search students...'}
                  className="gal-search__input"
                  aria-label="Search"
                />
              </div>
            </div>

            {!selectedAlbum && (
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="gal-back-btn"
              >
                <ArrowLeft size={15} className="gal-back-btn__icon" />
                <span>Back to Class Selection</span>
              </button>
            )}
          </div>

          {!selectedAlbum && orderedSkillAreas.length > 0 && (
            <div className="gal-filters scrollbar-hide" role="tablist" aria-label="Gallery categories">
              <button
                type="button"
                role="tab"
                aria-selected={skillFilter === 'all'}
                onClick={() => setSkillFilter('all')}
                className={`gal-chip ${skillFilter === 'all' ? 'gal-chip--active' : ''}`}
              >
                All
              </button>
              {orderedSkillAreas.map((a) => (
                <button
                  key={a._id}
                  type="button"
                  role="tab"
                  aria-selected={skillFilter === a._id}
                  onClick={() => setSkillFilter(a._id)}
                  className={`gal-chip ${skillFilter === a._id ? 'gal-chip--active' : ''}`}
                >
                  {a.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Content */}
        {loading ? (
          <div className="gal-grid">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="gal-skeleton animate-pulse">
                <div className="h-12 rounded-xl bg-white/10" />
                <div className="mt-4 flex gap-4">
                  <div className="h-28 w-36 shrink-0 rounded-xl bg-white/10" />
                  <div className="flex-1 space-y-3 py-1">
                    <div className="h-4 w-3/4 rounded bg-white/15" />
                    <div className="h-3 w-full rounded bg-white/10" />
                    <div className="h-3 w-1/2 rounded bg-white/10" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : selectedAlbum ? (
          !albumReady ? (
            <div className="gal-items-grid">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="gal-skeleton animate-pulse">
                  <div className="aspect-[4/3] rounded-xl bg-white/10" />
                </div>
              ))}
            </div>
          ) : visibleItems.length === 0 ? (
            <div className="gal-empty animate-entrance-fade">
              <Inbox size={44} className="gal-empty__icon" />
              <h3 className="gal-empty__title">{query ? 'No matching items' : 'No items in this album'}</h3>
              <p className="gal-empty__desc">
                {query ? 'Try a different search term.' : 'Approved student work will appear here.'}
              </p>
            </div>
          ) : (
            <div className="gal-items-grid">
              {visibleItems.map((item, i) => {
                const media = resolveMedia(item);
                return (
                  <div
                    key={item._id}
                    className="gal-item-card group animate-stagger"
                    style={{ animationDelay: `${Math.min(i, 16) * 55}ms` }}
                  >
                    {media.hasPlayableVideo ? (
                      <button type="button" onClick={() => openLightbox(visibleItems, i)} className="relative block aspect-[4/3] w-full overflow-hidden bg-[#031332]">
                        {media.thumb
                          ? <img src={media.thumb} alt={item.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                          : <div className="flex h-full w-full items-center justify-center bg-[#061B49]"><Video size={30} className="text-[#FFD978]/60" /></div>}
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#031332]/80 text-[#FFC629] shadow-lg ring-2 ring-[#FFC629]/70 transition-transform duration-300 group-hover:scale-110">
                            <Play size={22} className="ml-0.5" fill="currentColor" />
                          </span>
                        </div>
                      </button>
                    ) : media.hasImage ? (
                      <button type="button" onClick={() => openLightbox(visibleItems, i)} className="relative block aspect-[4/3] w-full overflow-hidden bg-slate-100">
                        <img src={media.imageSrc} alt={item.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                      </button>
                    ) : (
                      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-1 bg-slate-100 px-2 text-center">
                        {media.isVideoType ? <span className="text-xs text-slate-400">Video not available</span> : <Image size={30} className="text-slate-300" />}
                      </div>
                    )}
                    <div className="flex flex-1 flex-col p-3 sm:p-4">
                      <p className="line-clamp-1 text-sm font-bold text-[#061B49]">{item.title}</p>
                      {item.caption && <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{item.caption}</p>}
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <span className="rounded-full bg-[#061B49] px-2 py-0.5 text-[10px] font-bold uppercase text-[#FFD978]">{item.type}</span>
                        <WatchLink kind={media.kind} href={media.source} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : filteredAlbums.length === 0 ? (
          <div className="gal-empty animate-entrance-fade">
            <Inbox size={44} className="gal-empty__icon" />
            <h3 className="gal-empty__title">{query || skillFilter !== 'all' ? 'No matching albums' : 'No gallery albums yet'}</h3>
            <p className="gal-empty__desc">
              {query || skillFilter !== 'all' ? 'Try adjusting your search or filters.' : 'Approved student work will appear here.'}
            </p>
          </div>
        ) : (
          <div className="gal-grid">
            {filteredAlbums.map((album) => {
              const cover = album.coverImageUrl || album.coverImage;
              const hasCover = Boolean(cover && (isImage(cover) || cover.startsWith('data:')));
              const count = (itemsByAlbum[album._id] || []).length;
              const area = areaName(album.skillArea);
              return (
                <GalleryAlbumCard
                  key={album._id}
                  album={album}
                  count={count}
                  areaName={area}
                  hasCover={hasCover}
                  cover={cover}
                  onOpen={openAlbum}
                />
              );
            })}
          </div>
        )}
      </AuditoriumStage>

      {/* Lightbox / player */}
      <Modal open={!!lightbox} onClose={closeLightbox} title={lightboxItem?.title || ''} size="xl" overlayClassName="bg-slate-900/70 backdrop-blur-sm">
        {lightboxItem && lightboxMedia && (
          <div className="flex flex-col gap-3">
            <div key={lightboxItem._id} className="relative flex items-center justify-center overflow-hidden rounded-xl bg-slate-900 animate-entrance-fade">
              {lightboxMedia.hasEmbed ? (
                <div className="aspect-video w-full">
                  <iframe className="h-full w-full" src={lightboxMedia.embed} title={lightboxItem.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" />
                </div>
              ) : lightboxMedia.hasDirect ? (
                <video src={lightboxMedia.directVideo} className="max-h-[70vh] w-full object-contain" controls autoPlay />
              ) : lightboxMedia.hasImage ? (
                <img src={lightboxMedia.imageSrc} alt={lightboxItem.title} className="max-h-[70vh] w-full object-contain" />
              ) : (
                <div className="flex aspect-video w-full items-center justify-center text-sm text-slate-400">
                  {lightboxMedia.isVideoType ? 'Video not available' : 'No preview available'}
                </div>
              )}
              {lightboxCount > 1 && (
                <>
                  <button type="button" onClick={() => step(-1)} aria-label="Previous"
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white hover:bg-black/70">
                    <ChevronLeft size={20} />
                  </button>
                  <button type="button" onClick={() => step(1)} aria-label="Next"
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white hover:bg-black/70">
                    <ChevronRight size={20} />
                  </button>
                </>
              )}
            </div>
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                {lightboxItem.caption && <p className="text-sm text-slate-600">{lightboxItem.caption}</p>}
                <WatchLink kind={lightboxMedia.kind} href={lightboxMedia.source} />
              </div>
              {lightboxCount > 1 && <span className="shrink-0 text-xs text-slate-400">{lightbox.index + 1} / {lightboxCount}</span>}
            </div>
          </div>
        )}
      </Modal>
    </PublicLayout>
  );
}
