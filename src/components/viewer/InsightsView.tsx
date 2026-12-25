import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Clock, Film, Tv } from 'lucide-react';
import type { SafeAccount, Title, ViewingInsights } from '../../../shared/types';
import { api } from '../../services/api';
import { formatDateShort } from '../../lib/utils';
import { Button } from '../ui/primitives';

export function InsightsView({
  account,
  activeProfileId,
  onRequireAuth,
  onSelectTitle,
}: {
  account: SafeAccount | null;
  activeProfileId?: string;
  onRequireAuth: () => void;
  onSelectTitle: (title: Title) => void;
}) {
  const [data, setData] = useState<ViewingInsights | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!account) {
      setLoading(false);
      return;
    }
    setLoading(true);
    api
      .getInsights()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [account?.id, activeProfileId]);

  if (!account) {
    return (
      <div className="max-w-3xl mx-auto px-5 md:px-10 py-20 text-center space-y-4">
        <BarChart3 className="w-10 h-10 text-[#E13C40] mx-auto" />
        <h1 className="font-display text-3xl font-semibold text-[#F5F5F7]">My Viewing Insights</h1>
        <p className="text-sm text-[#A4A4B2]">Sign in to see your watch hours, favourite genres, languages, and monthly viewing trends.</p>
        <Button onClick={onRequireAuth}>Sign In</Button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-10 py-12 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-mono uppercase tracking-wider text-[#D4A95A]">Personal Activity</p>
        <h1 className="font-display text-3xl md:text-5xl font-semibold text-[#F5F5F7] tracking-tight">
          My Viewing Insights
        </h1>
        <p className="text-sm text-[#A4A4B2]">
          Computed from stored viewing history on your active profile.
          {data?.isPartiallySample ? ' Historical monthly bars include sample baseline values until more titles are watched.' : ''}
        </p>
      </div>

      {loading || !data ? (
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="h-24 rounded-lg bg-white/[0.04]" />
          <div className="h-24 rounded-lg bg-white/[0.04]" />
          <div className="h-24 rounded-lg bg-white/[0.04]" />
        </div>
      ) : (
        <>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="border border-white/[0.08] bg-[#141418] rounded-lg p-5">
              <div className="flex items-center justify-between text-xs text-[#71717E]">
                <span>Total Watch Hours</span>
                <Clock className="w-4 h-4 text-[#E13C40]" />
              </div>
              <p className="font-display text-3xl font-semibold text-[#F5F5F7] mt-2 tabular-nums">
                {data.totalWatchHours} hrs
              </p>
            </div>
            <div className="border border-white/[0.08] bg-[#141418] rounded-lg p-5">
              <div className="flex items-center justify-between text-xs text-[#71717E]">
                <span>Movies Watched</span>
                <Film className="w-4 h-4 text-[#D4A95A]" />
              </div>
              <p className="font-display text-3xl font-semibold text-[#F5F5F7] mt-2 tabular-nums">
                {data.moviesWatched}
              </p>
            </div>
            <div className="border border-white/[0.08] bg-[#141418] rounded-lg p-5">
              <div className="flex items-center justify-between text-xs text-[#71717E]">
                <span>Episodes Watched</span>
                <Tv className="w-4 h-4 text-[#6FCF97]" />
              </div>
              <p className="font-display text-3xl font-semibold text-[#F5F5F7] mt-2 tabular-nums">
                {data.episodesWatched}
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="border border-white/[0.08] bg-[#141418] rounded-lg p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#F5F5F7]">
                Monthly Watch Activity (hours)
                {data.isPartiallySample && (
                  <span className="ml-2 text-[11px] font-normal text-[#71717E]">Includes sample baseline</span>
                )}
              </h2>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthlyActivity}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="month" stroke="#71717E" fontSize={12} />
                    <YAxis stroke="#71717E" fontSize={12} />
                    <Tooltip
                      contentStyle={{ background: '#141418', border: '1px solid rgba(255,255,255,0.12)', fontSize: 12 }}
                    />
                    <Bar dataKey="hours" fill="#E13C40" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="border border-white/[0.08] bg-[#141418] rounded-lg p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#F5F5F7]">Favourite Genres & Languages</h2>
              <div className="space-y-3">
                {data.favouriteGenres.length === 0 ? (
                  <p className="text-xs text-[#71717E]">Watch a title to unlock genre insights.</p>
                ) : (
                  data.favouriteGenres.map((g) => (
                    <div key={g.genre} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#F5F5F7]">{g.genre}</span>
                        <span className="text-[#A4A4B2] tabular-nums">{g.minutes} min</span>
                      </div>
                      <div className="h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#D4A95A]"
                          style={{
                            width: `${Math.min(100, (g.minutes / Math.max(1, data.favouriteGenres[0].minutes)) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>

              {data.languages.length > 0 && (
                <div className="pt-4 border-t border-white/[0.06] space-y-2">
                  <p className="text-xs text-[#71717E]">Most-watched languages</p>
                  <div className="flex flex-wrap gap-3 text-xs text-[#D1D1DA]">
                    {data.languages.map((l) => (
                      <span key={l.language} className="tabular-nums">
                        <strong className="text-[#F5F5F7]">{l.language}</strong> · {l.minutes}m
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-[#F5F5F7]">Recently Watched</h2>
            {data.recentlyWatched.length === 0 ? (
              <p className="text-sm text-[#A4A4B2]">No titles watched yet on this profile.</p>
            ) : (
              <div className="border border-white/[0.08] rounded-lg overflow-hidden">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#141418] text-xs text-[#71717E] border-b border-white/[0.08]">
                    <tr>
                      <th className="py-3 px-4 font-medium">Title</th>
                      <th className="py-3 px-4 font-medium">Language</th>
                      <th className="py-3 px-4 font-medium">Progress</th>
                      <th className="py-3 px-4 font-medium text-right">Last Watched</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] bg-[#111115]">
                    {data.recentlyWatched.map((rw) => (
                      <tr key={`${rw.title.id}-${rw.updatedAt}`}>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => onSelectTitle(rw.title)}
                            className="text-[#F5F5F7] hover:text-[#E13C40] font-medium cursor-pointer"
                          >
                            {rw.title.title}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#A4A4B2]">{rw.title.language}</td>
                        <td className="py-3 px-4 text-xs text-[#D4A95A] tabular-nums">{rw.percentComplete}%</td>
                        <td className="py-3 px-4 text-xs text-[#71717E] text-right tabular-nums">
                          {formatDateShort(rw.updatedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
