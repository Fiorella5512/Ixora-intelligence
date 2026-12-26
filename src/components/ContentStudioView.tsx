import { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { BookmarkSimple, CircleNotch, Copy, DownloadSimple, Plus, Trash } from '@phosphor-icons/react';
import type { CarouselSlide, ContentDraft, UserPreferences } from '../types';
import { INITIAL_CAROUSEL_SLIDES } from '../data/referenceData';
import { readApiJson } from '../utils/api';
import { formatRatio } from '../utils/contrast';

const SLIDE_PALETTES = [
  { name: 'Deep Navy', bg: '#0D1B2A', text: '#FAF8F3', accent: '#D4B06A' },
  { name: 'Cream Paper', bg: '#FAF8F3', text: '#0D1B2A', accent: '#7D5E21' },
  { name: 'Soft Grey', bg: '#F0F2F5', text: '#0D1B2A', accent: '#7D5E21' },
  { name: 'Pure White', bg: '#FFFFFF', text: '#0D1B2A', accent: '#0D1B2A' },
];

export function ContentStudioView({
  preferences,
  initialIdea = '',
  drafts,
  onSaveDraft,
  onDeleteDraft,
}: {
  preferences: UserPreferences;
  initialIdea?: string;
  drafts: ContentDraft[];
  onSaveDraft: (draft: Omit<ContentDraft, 'ownerId' | 'createdAt' | 'updatedAt'>) => void;
  onDeleteDraft: (draft: ContentDraft) => void;
}) {
  const [mode, setMode] = useState<'writer' | 'carousel'>('writer');

  // Voice-preserving writer
  const [rawIdea, setRawIdea] = useState(initialIdea);
  const [format, setFormat] = useState<'post' | 'thread' | 'brief'>('post');
  const [platform, setPlatform] = useState('LinkedIn');
  const [voiceSample, setVoiceSample] = useState(preferences.voiceSample);
  const [goal, setGoal] = useState('Clarity and informed discussion');

  useEffect(() => {
    if (initialIdea) setRawIdea(initialIdea);
  }, [initialIdea]);

  useEffect(() => {
    if (preferences.voiceSample) setVoiceSample(preferences.voiceSample);
  }, [preferences.voiceSample]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [draftResult, setDraftResult] = useState<{
    title: string;
    draft: string;
    voiceNotes: string;
    structuralChoices: string[];
    factCheckReminders: string[];
  } | null>(null);

  // Carousel Storyboard Builder (inspired by attached Flyer Carousel guide)
  const [carouselTitle, setCarouselTitle] = useState('Cross-domain thinking');
  const [slides, setSlides] = useState<CarouselSlide[]>(INITIAL_CAROUSEL_SLIDES);
  const [selectedSlideId, setSelectedSlideId] = useState<string>(INITIAL_CAROUSEL_SLIDES[0].id);
  const [exporting, setExporting] = useState(false);
  const slideRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const selectedSlide = slides.find((s) => s.id === selectedSlideId) ?? slides[0];

  async function generateDraft(e: React.FormEvent) {
    e.preventDefault();
    if (rawIdea.trim().length < 5) {
      setError('Share a rough idea (at least 5 characters).');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/ixora/studio/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawIdea, format, platform, voiceSample, goal }),
      });
      const json = await readApiJson<{
        title: string;
        draft: string;
        voiceNotes: string;
        structuralChoices: string[];
        factCheckReminders: string[];
      }>(res, 'Drafting failed.');
      setDraftResult(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  }

  async function generateCarouselFromIdea() {
    if (rawIdea.trim().length < 5) {
      setError('Enter a rough idea in the text box to build a slide storyboard.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/ixora/studio/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawIdea,
          format: 'carousel',
          platform: 'LinkedIn / Instagram 4:5',
          voiceSample,
          goal,
        }),
      });
      const json = await readApiJson<{
        title?: string;
        slides?: Array<{
          kind: CarouselSlide['kind'];
          bigValue?: string;
          headline: string;
          body: string;
        }>;
      }>(res, 'Could not generate storyboard.');
      const handle = slides[0]?.handle || '@yourhandle';
      const generated: CarouselSlide[] = (json.slides || []).map(
        (s: { kind: CarouselSlide['kind']; bigValue?: string; headline: string; body: string }, idx: number) => {
          const pal = SLIDE_PALETTES[idx % SLIDE_PALETTES.length];
          return {
            id: `gen-${Date.now()}-${idx}`,
            kind: s.kind || 'point',
            bigValue: s.bigValue || '',
            headline: s.headline,
            body: s.body,
            bgHex: pal.bg,
            textHex: pal.text,
            accentHex: pal.accent,
            handle,
          };
        }
      );
      if (generated.length > 0) {
        setCarouselTitle(json.title || 'IXORA Storyboard');
        setSlides(generated);
        setSelectedSlideId(generated[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Storyboard generation failed.');
    } finally {
      setLoading(false);
    }
  }

  function updateSlide(id: string, patch: Partial<CarouselSlide>) {
    setSlides((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  function addSlide() {
    const idx = slides.length;
    const pal = SLIDE_PALETTES[idx % SLIDE_PALETTES.length];
    const next: CarouselSlide = {
      id: `slide-${Date.now()}`,
      kind: 'point',
      bigValue: 'Point',
      headline: 'One clear idea per slide.',
      body: 'Keep sentences tight, avoid jargon, and let contrast carry the hierarchy.',
      bgHex: pal.bg,
      textHex: pal.text,
      accentHex: pal.accent,
      handle: slides[0]?.handle || '@yourhandle',
    };
    setSlides((prev) => [...prev, next]);
    setSelectedSlideId(next.id);
  }

  function removeSlide(id: string) {
    if (slides.length <= 1) return;
    const remaining = slides.filter((s) => s.id !== id);
    setSlides(remaining);
    if (selectedSlideId === id) setSelectedSlideId(remaining[0].id);
  }

  async function exportAllPngs() {
    setExporting(true);
    try {
      for (let i = 0; i < slides.length; i++) {
        const el = slideRefs.current[slides[i].id];
        if (!el) continue;
        const dataUrl = await toPng(el, {
          pixelRatio: 3,
          cacheBust: true,
        });
        const link = document.createElement('a');
        link.download = `${String(i + 1).padStart(2, '0')}-${slides[i].kind}.png`;
        link.href = dataUrl;
        link.click();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed in this browser.');
    } finally {
      setExporting(false);
    }
  }

  function copyDraft() {
    if (!draftResult) return;
    navigator.clipboard
      .writeText(draftResult.draft)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {
        setError('Could not copy automatically. Select the draft text and copy manually.');
      });
  }

  function openSavedDraft(d: ContentDraft) {
    setError('');
    if (d.rawIdea) setRawIdea(d.rawIdea);
    if (d.kind === 'carousel') {
      try {
        const parsed = JSON.parse(d.body) as CarouselSlide[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCarouselTitle(d.title);
          setSlides(parsed);
          setSelectedSlideId(parsed[0].id);
          setMode('carousel');
          return;
        }
      } catch {
        setError('Could not restore this storyboard layout.');
        return;
      }
    }
    setFormat(d.kind === 'thread' || d.kind === 'brief' ? d.kind : 'post');
    setPlatform(d.platform);
    setDraftResult({
      title: d.title,
      draft: d.body,
      voiceNotes: 'Restored from saved drafts.',
      structuralChoices: [],
      factCheckReminders: [],
    });
    setMode('writer');
  }

  return (
    <div className="space-y-8">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#0D1B2A]">
          Content Studio
        </h1>
        <p className="mt-2.5 text-[#475569] leading-relaxed">
          Transform rough notes into structured writing while preserving your own voice—or build contrast-checked 4:5 editorial carousels ready for LinkedIn and social publishing.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 p-1 bg-[#F0F2F5] w-fit">
        <button
          type="button"
          onClick={() => setMode('writer')}
          className={`px-4 py-2 min-h-[44px] text-sm font-medium transition-colors whitespace-nowrap ${
            mode === 'writer' ? 'bg-[#0D1B2A] text-[#FAF8F3]' : 'text-[#475569] hover:text-[#0D1B2A]'
          }`}
        >
          Voice-preserving writer
        </button>
        <button
          type="button"
          onClick={() => setMode('carousel')}
          className={`px-4 py-2 min-h-[44px] text-sm font-medium transition-colors whitespace-nowrap ${
            mode === 'carousel' ? 'bg-[#0D1B2A] text-[#FAF8F3]' : 'text-[#475569] hover:text-[#0D1B2A]'
          }`}
        >
          Carousel storyboard
        </button>
      </div>

      {mode === 'writer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form onSubmit={generateDraft} className="lg:col-span-6 bg-white p-6 border border-[#E5E7EB] space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="studio-idea" className="block text-sm font-medium text-[#0D1B2A]">
                Rough idea or research note
              </label>
              <textarea
                id="studio-idea"
                rows={5}
                value={rawIdea}
                onChange={(e) => setRawIdea(e.target.value)}
                placeholder="Write your raw observation, bullets, or link notes—no need to polish."
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm text-[#111827] resize-y"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="studio-format" className="block text-sm font-medium text-[#0D1B2A]">
                  Format
                </label>
                <select
                  id="studio-format"
                  value={format}
                  onChange={(e) => setFormat(e.target.value as 'post' | 'thread' | 'brief')}
                  className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                >
                  <option value="post">Single structured post</option>
                  <option value="thread">Multi-part thread</option>
                  <option value="brief">Analytical note / newsletter</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="studio-platform" className="block text-sm font-medium text-[#0D1B2A]">
                  Platform
                </label>
                <input
                  id="studio-platform"
                  type="text"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="studio-voice" className="block text-sm font-medium text-[#0D1B2A]">
                Your writing voice sample
              </label>
              <textarea
                id="studio-voice"
                rows={3}
                value={voiceSample}
                onChange={(e) => setVoiceSample(e.target.value)}
                placeholder="Paste a paragraph you wrote or describe your natural cadence."
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="studio-goal" className="block text-sm font-medium text-[#0D1B2A]">
                Goal
              </label>
              <input
                id="studio-goal"
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
              />
            </div>

            {error && <p role="alert" className="text-sm text-[#9B1C2C]">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="px-6 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42] disabled:opacity-60 inline-flex items-center gap-2"
            >
              {loading ? <CircleNotch className="w-4 h-4 animate-spin" weight="regular" /> : 'Structure draft'}
            </button>
          </form>

          <div className="lg:col-span-6 space-y-5">
            {draftResult ? (
              <div className="bg-white p-6 border border-[#E5E7EB] space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <h2 className="font-display text-xl font-medium text-[#0D1B2A]">
                    {draftResult.title}
                  </h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={copyDraft}
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] bg-[#F0F2F5] text-xs font-medium text-[#0D1B2A] hover:bg-[#E5E7EB]"
                    >
                      <Copy className="w-3.5 h-3.5" weight="regular" aria-hidden="true" />
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSaveDraft({
                          kind: format,
                          title: draftResult.title,
                          rawIdea,
                          body: draftResult.draft,
                          platform,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] bg-[#0D1B2A] text-xs font-medium text-[#FAF8F3] hover:bg-[#162B42]"
                    >
                      <BookmarkSimple className="w-3.5 h-3.5 text-[#D4B06A]" weight="regular" aria-hidden="true" />
                      Save draft
                    </button>
                  </div>
                </div>
                <div className="p-4 bg-[#FAF8F3] border border-[#E5E7EB] text-sm text-[#111827] whitespace-pre-wrap leading-relaxed">
                  {draftResult.draft}
                </div>
                <div className="space-y-2 text-sm text-[#475569]">
                  <p>
                    <span className="font-medium text-[#0D1B2A]">Voice notes: </span>
                    {draftResult.voiceNotes}
                  </p>
                  {draftResult.factCheckReminders.length > 0 && (
                    <div>
                      <p className="font-medium text-[#0D1B2A] mb-1">Verify before publishing</p>
                      <ul className="space-y-1">
                        {draftResult.factCheckReminders.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-[#F0F2F5] p-6 text-sm text-[#475569] leading-relaxed">
                Your structured draft, voice-preservation notes, and fact-check reminders will appear here. IXORA never fabricates personal anecdotes or statistics.
              </div>
            )}

            {drafts.length > 0 && (
              <div className="bg-white p-6 border border-[#E5E7EB] space-y-3">
                <h3 className="font-display text-base font-medium text-[#0D1B2A]">
                  Saved drafts ({drafts.length})
                </h3>
                <ul className="divide-y divide-[#E5E7EB] border-t border-[#E5E7EB]">
                  {drafts.map((d, i) => (
                    <li key={d.id ?? i} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0D1B2A] truncate">{d.title}</p>
                        <p className="text-xs text-[#475569]">{d.kind} · {d.platform}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openSavedDraft(d)}
                          className="text-xs font-medium text-[#7D5E21] hover:text-[#0D1B2A] min-h-[36px] px-2"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDraft(d)}
                          aria-label={`Delete ${d.title}`}
                          className="text-[#9B1C2C] hover:opacity-75 min-w-[36px] min-h-[36px] inline-flex items-center justify-center"
                        >
                          <Trash className="w-4 h-4" weight="regular" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}

      {mode === 'carousel' && (
        <div className="space-y-8">
          <div className="bg-white p-6 border border-[#E5E7EB] space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
              <div className="lg:col-span-8 space-y-1.5">
                <label htmlFor="carousel-idea" className="block text-sm font-medium text-[#0D1B2A]">
                  Generate storyboard from an idea (optional)
                </label>
                <input
                  id="carousel-idea"
                  type="text"
                  value={rawIdea}
                  onChange={(e) => setRawIdea(e.target.value)}
                  placeholder="e.g., Why corporate acquisitions reshape hiring and regulation simultaneously"
                  className="w-full min-h-[44px] px-3.5 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                />
              </div>
              <div className="lg:col-span-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={generateCarouselFromIdea}
                  disabled={loading}
                  className="px-4 min-h-[44px] bg-[#0D1B2A] text-[#FAF8F3] text-sm font-medium hover:bg-[#162B42] disabled:opacity-60 whitespace-nowrap"
                >
                  {loading ? 'Building...' : 'Build storyboard'}
                </button>
                <button
                  type="button"
                  onClick={exportAllPngs}
                  disabled={exporting}
                  className="inline-flex items-center gap-1.5 px-4 min-h-[44px] bg-[#F3EDE0] text-[#0D1B2A] text-sm font-medium hover:bg-[#E7DEC8] whitespace-nowrap"
                >
                  <DownloadSimple className="w-4 h-4 text-[#7D5E21]" weight="regular" aria-hidden="true" />
                  {exporting ? 'Exporting...' : 'Export PNGs'}
                </button>
              </div>
            </div>
            {error && <p role="alert" className="text-sm text-[#9B1C2C]">{error}</p>}
          </div>

          {/* Slide Previews (4:5 portrait ratio, flat colors, WCAG verified) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {slides.map((slide, idx) => {
              const ratio = formatRatio(slide.textHex, slide.bgHex);
              const isSelected = selectedSlide?.id === slide.id;
              return (
                <div key={slide.id} className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSlideId(slide.id)}
                    className={`w-full text-left block p-0 transition-transform ${
                      isSelected ? 'ring-2 ring-[#7D5E21] ring-offset-2 ring-offset-[#FAF8F3]' : ''
                    }`}
                  >
                    <div
                      ref={(el) => {
                        slideRefs.current[slide.id] = el;
                      }}
                      className="w-full aspect-[4/5] p-6 flex flex-col justify-between"
                      style={{
                        backgroundColor: slide.bgHex,
                        color: slide.textHex,
                        fontFamily: "'Onest', system-ui, sans-serif",
                      }}
                    >
                      <div className="flex items-center justify-between text-xs tabular-nums opacity-85">
                        <span>{slide.handle}</span>
                        <span>{idx + 1}/{slides.length}</span>
                      </div>

                      <div className="space-y-3">
                        {slide.bigValue && (
                          <div
                            className="font-display text-3xl font-medium tracking-tight leading-none"
                            style={{ color: slide.accentHex }}
                          >
                            {slide.bigValue}
                          </div>
                        )}
                        <h3
                          className="font-display text-2xl font-medium leading-[1.12]"
                          style={{ color: slide.textHex }}
                        >
                          {slide.headline}
                        </h3>
                        <p className="text-xs leading-relaxed opacity-90" style={{ color: slide.textHex }}>
                          {slide.body}
                        </p>
                      </div>

                      <div className="flex items-center justify-between text-[11px] opacity-80">
                        <span>IXORA Studio</span>
                        <span>{idx < slides.length - 1 ? 'Swipe →' : 'Save'}</span>
                      </div>
                    </div>
                  </button>
                  <p className="text-xs text-[#475569] tabular-nums">
                    Slide {idx + 1} · {slide.kind} · Contrast {ratio}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Slide Editor */}
          {selectedSlide && (
            <div className="bg-white p-6 border border-[#E5E7EB] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-medium text-[#0D1B2A]">
                  Edit selected slide
                </h2>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={addSlide}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] bg-[#F0F2F5] text-sm font-medium text-[#0D1B2A] hover:bg-[#E5E7EB]"
                  >
                    <Plus className="w-4 h-4" weight="regular" aria-hidden="true" />
                    Add slide
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSlide(selectedSlide.id)}
                    disabled={slides.length <= 1}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] bg-[#FBEAED] text-sm font-medium text-[#9B1C2C] disabled:opacity-40"
                  >
                    <Trash className="w-4 h-4" weight="regular" aria-hidden="true" />
                    Remove
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onSaveDraft({
                        kind: 'carousel',
                        title: carouselTitle,
                        rawIdea,
                        body: JSON.stringify(slides),
                        platform: 'Carousel 4:5',
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] bg-[#0D1B2A] text-sm font-medium text-[#FAF8F3] hover:bg-[#162B42]"
                  >
                    <BookmarkSimple className="w-4 h-4 text-[#D4B06A]" weight="regular" aria-hidden="true" />
                    Save storyboard
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="s-big" className="block text-sm font-medium text-[#0D1B2A]">
                    Highlight word / figure
                  </label>
                  <input
                    id="s-big"
                    type="text"
                    value={selectedSlide.bigValue || ''}
                    onChange={(e) => updateSlide(selectedSlide.id, { bigValue: e.target.value })}
                    className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="s-handle" className="block text-sm font-medium text-[#0D1B2A]">
                    Handle
                  </label>
                  <input
                    id="s-handle"
                    type="text"
                    value={selectedSlide.handle}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSlides((prev) => prev.map((s) => ({ ...s, handle: val })));
                    }}
                    className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                  />
                </div>
                <div className="space-y-1.5 md:col-span-2">
                  <span className="block text-sm font-medium text-[#0D1B2A]">
                    Flat colour ground
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {SLIDE_PALETTES.map((pal) => (
                      <button
                        key={pal.name}
                        type="button"
                        onClick={() =>
                          updateSlide(selectedSlide.id, {
                            bgHex: pal.bg,
                            textHex: pal.text,
                            accentHex: pal.accent,
                          })
                        }
                        className="px-3 py-2 min-h-[44px] text-xs font-medium border border-[#D5D9DF]"
                        style={{ backgroundColor: pal.bg, color: pal.text }}
                      >
                        {pal.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="s-head" className="block text-sm font-medium text-[#0D1B2A]">
                    Headline
                  </label>
                  <input
                    id="s-head"
                    type="text"
                    value={selectedSlide.headline}
                    onChange={(e) => updateSlide(selectedSlide.id, { headline: e.target.value })}
                    className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="s-body" className="block text-sm font-medium text-[#0D1B2A]">
                    Supporting sentence
                  </label>
                  <input
                    id="s-body"
                    type="text"
                    value={selectedSlide.body}
                    onChange={(e) => updateSlide(selectedSlide.id, { body: e.target.value })}
                    className="w-full min-h-[44px] px-3 bg-[#FAF8F3] border border-[#D5D9DF] text-sm"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
