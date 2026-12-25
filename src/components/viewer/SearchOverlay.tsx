import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Search, X } from 'lucide-react';
import type { Title } from '../../../shared/types';
import { api } from '../../services/api';
import { TitleCard } from '../media/TitleCard';

const TYPES = [
  { key: 'ALL', label: 'All' },
  { key: 'MOVIE', label: 'Movies' },
  { key: 'SERIES', label: 'Series' },
];
const LANGUAGES = ['ALL', 'Tamil', 'Telugu', 'Hindi', 'English'];
const GENRES = ['ALL', 'Action', 'Drama', 'Comedy', 'Thriller', 'Romance'];
const YEARS = ['ALL', '2026', '2025', '2024', '2023'];
const AGE_RATINGS = ['ALL', 'U', 'U/A 7+', 'U/A 13+', 'U/A 16+', 'A 18+'];

function parseVoiceIntent(transcript: string) {
  const lower = transcript.toLowerCase();
  let nextType: string | null = null;
  let nextLang: string | null = null;
  let nextGenre: string | null = null;
  let cleanedQuery = lower;

  if (/\b(series|shows|web series)\b/.test(lower)) nextType = 'SERIES';
  else if (/\b(movies|movie|films|film)\b/.test(lower)) nextType = 'MOVIE';

  for (const lang of ['Tamil', 'Telugu', 'Hindi', 'English']) {
    if (lower.includes(lang.toLowerCase())) {
      nextLang = lang;
      cleanedQuery = cleanedQuery.replace(new RegExp(`\\b${lang.toLowerCase()}\\b`, 'g'), '');
      break;
    }
  }
  const genreSynonyms: Record<string, string> = {
    romantic: 'Romance',
    romance: 'Romance',
    comedy: 'Comedy',
    funny: 'Comedy',
    action: 'Action',
    thriller: 'Thriller',
    suspense: 'Thriller',
    drama: 'Drama',
  };
  for (const [word, mapped] of Object.entries(genreSynonyms)) {
    if (new RegExp(`\\b${word}\\b`).test(lower)) {
      nextGenre = mapped;
      cleanedQuery = cleanedQuery.replace(new RegExp(`\\b${word}\\b`, 'g'), '');
      break;
    }
  }

  cleanedQuery = cleanedQuery
    .replace(/\b(show me|find me|find|search for|search|play|movies|movie|films|film|series|shows|starring|with|released|recently|latest|new|best|good|the|a|an|in|of)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return { nextType, nextLang, nextGenre, cleanedQuery };
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: { 0: { 0: { transcript: string } } } }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export function SearchOverlay({
  open,
  initialLanguage = 'ALL',
  initialType = 'ALL',
  isKidsProfile,
  onClose,
  onSelectTitle,
}: {
  open: boolean;
  initialLanguage?: string;
  initialType?: string;
  isKidsProfile: boolean;
  onClose: () => void;
  onSelectTitle: (title: Title) => void;
}) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState(initialType);
  const [language, setLanguage] = useState(initialLanguage);
  const [genre, setGenre] = useState('ALL');
  const [year, setYear] = useState('ALL');
  const [ageRating, setAgeRating] = useState('ALL');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [results, setResults] = useState<Title[]>([]);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    if (open) {
      setType(initialType);
      setLanguage(initialLanguage);
      setVoiceNote(null);
    } else if (recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
    }
  }, [open, initialType, initialLanguage]);

  const toggleVoiceSearch = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceNote('Voice search is not supported in this browser. Type your request instead, e.g. "Tamil comedy movies".');
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    try {
      const rec = new SpeechRec();
      recognitionRef.current = rec;
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setVoiceNote('Listening… Try "Show me Tamil comedy movies" or "Find romantic movies".');
      setListening(true);

      rec.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        const parsed = parseVoiceIntent(transcript);
        if (parsed.nextType) setType(parsed.nextType);
        if (parsed.nextLang) setLanguage(parsed.nextLang);
        if (parsed.nextGenre) setGenre(parsed.nextGenre);
        setQuery(parsed.cleanedQuery);
        setVoiceNote(`Heard: "${transcript}"`);
      };
      rec.onerror = (ev) => {
        setListening(false);
        setVoiceNote(
          ev.error === 'not-allowed'
            ? 'Microphone permission was denied. Allow mic access or use text search.'
            : 'Could not capture audio. Please try again or type your search.'
        );
      };
      rec.onend = () => {
        setListening(false);
      };
      rec.start();
    } catch {
      setListening(false);
      setVoiceNote('Could not start voice search. Please use the search box instead.');
    }
  };

  useEffect(() => {
    if (!open) return;
    let active = true;
    const trimmed = query.trim();
    if (trimmed.length >= 2) {
      api
        .getSearchSuggestions(trimmed)
        .then((res) => {
          if (active) setSuggestions(res.suggestions || []);
        })
        .catch(() => {
          if (active) setSuggestions([]);
        });
    } else {
      setSuggestions([]);
    }
    setLoading(true);
    const timer = window.setTimeout(() => {
      api
        .searchCatalog({ q: query, type, language, genre, year, ageRating })
        .then((res) => {
          if (active) setResults(res.results);
        })
        .catch(() => {
          if (active) setResults([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, query, type, language, genre, year, ageRating, isKidsProfile]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-[#0B0B0D]/98 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Search catalog">
      <div className="max-w-7xl mx-auto px-5 md:px-10 py-6 space-y-6">
        {/* Search header */}
        <div className="flex items-center gap-4 border-b border-white/[0.12] pb-4">
          <Search className="w-5 h-5 text-[#A4A4B2] shrink-0" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
            }}
            placeholder="Search movies, series, cast, genres, or try voice search..."
            className="flex-1 bg-transparent text-lg md:text-xl text-[#F5F5F7] placeholder:text-[#71717E] focus:outline-none"
          />
          <button
            type="button"
            onClick={toggleVoiceSearch}
            aria-label={listening ? 'Stop voice search' : 'Start voice search'}
            title="Voice Search"
            className={`p-2 rounded-md transition-colors cursor-pointer ${
              listening
                ? 'bg-[#E13C40] text-white'
                : 'text-[#A4A4B2] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-2 rounded-md text-[#A4A4B2] hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {voiceNote && (
          <div className="flex items-center justify-between gap-3 text-xs px-3.5 py-2 rounded-md border border-white/[0.08] bg-[#141418] text-[#D1D1DA]">
            <span>{voiceNote}</span>
            <button
              type="button"
              onClick={() => setVoiceNote(null)}
              className="text-[#71717E] hover:text-white cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#71717E]">Suggestions:</span>
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setQuery(s)}
                className="px-2.5 py-1 rounded border border-white/[0.1] bg-[#141418] text-[#D1D1DA] hover:text-white hover:border-[#E13C40]/60 transition-colors cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Interactive Filter Controls */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-center gap-1 bg-[#141418] p-1 rounded-md">
            {TYPES.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setType(t.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  type === t.key ? 'bg-[#E13C40] text-white' : 'text-[#A4A4B2] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {LANGUAGES.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  language === lang
                    ? 'bg-white/15 text-white'
                    : 'text-[#A4A4B2] hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {lang === 'ALL' ? 'All Languages' : lang}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {GENRES.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenre(g)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  genre === g
                    ? 'bg-white/15 text-white'
                    : 'text-[#A4A4B2] hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {g === 'ALL' ? 'All Genres' : g}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <select
              aria-label="Filter by release year"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="h-8 px-2.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-[#F5F5F7] focus:outline-none focus:border-white/30"
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y === 'ALL' ? 'All Years' : y}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by age rating"
              value={ageRating}
              onChange={(e) => setAgeRating(e.target.value)}
              className="h-8 px-2.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-[#F5F5F7] focus:outline-none focus:border-white/30"
            >
              {AGE_RATINGS.map((r) => (
                <option key={r} value={r}>
                  {r === 'ALL' ? 'All Ratings' : r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#71717E]">
          <span>
            {loading
              ? 'Searching catalog...'
              : `${results.length} title${results.length === 1 ? '' : 's'} available`}
            {isKidsProfile ? ' · Filtered for Kids profile' : ''}
          </span>
          <span>Unpublished and expired rights are automatically excluded</span>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="aspect-[2/3] rounded-md bg-white/[0.04]" />
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="py-16 text-center space-y-2 border border-white/[0.08] rounded-lg bg-[#141418]">
            <p className="text-base font-medium text-[#F5F5F7]">No matching titles found</p>
            <p className="text-sm text-[#A4A4B2]">
              Try searching a different actor, genre, or resetting your active filters.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-5">
            {results.map((t) => (
              <TitleCard
                key={t.id}
                title={t}
                onSelect={(selected) => {
                  onClose();
                  onSelectTitle(selected);
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
