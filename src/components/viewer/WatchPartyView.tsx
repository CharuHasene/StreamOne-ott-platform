import { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Crown,
  LogOut,
  Pause,
  Play,
  Send,
  Users,
  Video,
} from 'lucide-react';
import type { SafeAccount, Title, WatchPartyMessage, WatchPartyRoom } from '../../../shared/types';
import { api } from '../../services/api';
import { formatTime } from '../../lib/utils';
import { PosterArt } from '../media/PosterArt';
import { Button, Input, Label } from '../ui/primitives';

export function WatchPartyView({
  account,
  activeProfileId,
  initialCode,
  initialTitleId,
  onRequireAuth,
  onToast,
}: {
  account: SafeAccount | null;
  activeProfileId?: string;
  initialCode?: string;
  initialTitleId?: string;
  onRequireAuth: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [catalog, setCatalog] = useState<Title[]>([]);
  const [selectedTitleId, setSelectedTitleId] = useState(initialTitleId || '');
  const [joinCode, setJoinCode] = useState(initialCode || '');
  const [room, setRoom] = useState<WatchPartyRoom | null>(null);
  const [roomTitle, setRoomTitle] = useState<Title | null>(null);
  const [chatText, setChatText] = useState('');
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState(false);
  const [displayPos, setDisplayPos] = useState(0);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .searchCatalog({})
      .then((res) => {
        setCatalog(res.results);
        if (!selectedTitleId && res.results.length > 0) {
          setSelectedTitleId(initialTitleId || res.results[0].id);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTitleId, activeProfileId]);

  useEffect(() => {
    if (!room) {
      setConnected(false);
      return;
    }
    setDisplayPos(room.positionSeconds);
    const es = new EventSource(api.getWatchPartyStreamUrl(room.code));

    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);

    es.addEventListener('room:update', (ev) => {
      try {
        const nextRoom = JSON.parse((ev as MessageEvent).data) as WatchPartyRoom;
        setRoom(nextRoom);
        setDisplayPos(nextRoom.positionSeconds);
      } catch {
        // Ignore malformed payloads
      }
    });

    es.addEventListener('playback:sync', (ev) => {
      try {
        const sync = JSON.parse((ev as MessageEvent).data) as {
          playbackState: 'PAUSED' | 'PLAYING';
          positionSeconds: number;
          updatedAt: string;
        };
        setRoom((prev) =>
          prev
            ? {
                ...prev,
                playbackState: sync.playbackState,
                positionSeconds: sync.positionSeconds,
                updatedAt: sync.updatedAt,
              }
            : prev
        );
        setDisplayPos(sync.positionSeconds);
      } catch {
        // Ignore
      }
    });

    es.addEventListener('chat:message', (ev) => {
      try {
        const msg = JSON.parse((ev as MessageEvent).data) as WatchPartyMessage;
        setRoom((prev) => {
          if (!prev || prev.messages.some((m) => m.id === msg.id)) return prev;
          return { ...prev, messages: [...prev.messages, msg] };
        });
      } catch {
        // Ignore
      }
    });

    return () => {
      es.close();
      setConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.code]);

  // Smooth local clock advance when host has playback in PLAYING state
  useEffect(() => {
    if (!room || room.playbackState !== 'PLAYING') return;
    const t = window.setInterval(() => {
      setDisplayPos((p) => p + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, [room?.playbackState, room?.code]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room?.messages.length]);

  const isHost = Boolean(account && room && room.hostAccountId === account.id);

  const handleCreate = async () => {
    if (!account) {
      onRequireAuth();
      return;
    }
    if (!selectedTitleId) return;
    setBusy(true);
    try {
      const res = await api.createWatchParty({ titleId: selectedTitleId });
      const detail = await api.getWatchParty(res.room.code);
      setRoom(detail.room);
      setRoomTitle(detail.title);
      onToast(`Watch Party ${res.room.code} created. Share the code to invite friends.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create watch party.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) {
      onRequireAuth();
      return;
    }
    const clean = joinCode.trim().toUpperCase();
    if (!clean) return;
    setBusy(true);
    try {
      const res = await api.joinWatchParty(clean);
      setRoom(res.room);
      setRoomTitle(res.title);
      onToast(`Joined watch party ${res.room.code}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not join watch party.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleControl = async (action: 'PLAY' | 'PAUSE' | 'SEEK', pos = displayPos) => {
    if (!room) return;
    try {
      await api.controlWatchParty(room.code, action, pos);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Only the host can control playback.', 'error');
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room || !chatText.trim()) return;
    const text = chatText.trim();
    setChatText('');
    try {
      await api.sendWatchPartyChat(room.code, text);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not send message.', 'error');
    }
  };

  const handleLeave = async () => {
    if (!room) return;
    try {
      await api.leaveWatchParty(room.code);
    } catch {
      // Ignore
    }
    setRoom(null);
    setRoomTitle(null);
  };

  const copyInviteCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      onToast(`Copied invite code ${room.code}.`);
    } catch {
      onToast(`Invite code: ${room.code}`);
    }
  };

  if (!account) {
    return (
      <div className="max-w-3xl mx-auto px-5 md:px-10 py-20 text-center space-y-4">
        <Users className="w-10 h-10 text-[#E13C40] mx-auto" />
        <h1 className="font-display text-3xl font-semibold text-[#F5F5F7]">Watch Party</h1>
        <p className="text-sm text-[#A4A4B2] max-w-md mx-auto">
          Sign in to create a private synchronized room, share an invite code, and watch together with live chat. Entitlement rules apply to every participant.
        </p>
        <Button onClick={onRequireAuth}>Sign In to Start</Button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-5 md:px-10 py-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D4A95A]">
            <Users className="w-3.5 h-3.5" />
            <span>Server-Synced via Live Event Stream</span>
          </div>
          <h1 className="font-display text-3xl md:text-5xl font-semibold text-[#F5F5F7] tracking-tight">
            Watch Together
          </h1>
          <p className="text-sm text-[#A4A4B2]">
            Host-controlled play, pause, and seek sync with live chat. Every participant must pass plan, territory, and age-rating entitlement checks.
          </p>
        </div>

        {room && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={copyInviteCode}>
              <Copy className="w-3.5 h-3.5" />
              <span className="font-mono">{room.code}</span>
            </Button>
            <Button variant="danger" size="sm" onClick={handleLeave}>
              <LogOut className="w-3.5 h-3.5" />
              <span>Leave</span>
            </Button>
          </div>
        )}
      </div>

      {!room ? (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="border border-white/[0.08] bg-[#141418] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#F5F5F7]">Create a Private Party</h2>
            <p className="text-xs text-[#A4A4B2]">
              Pick an available movie or series. StreamOne generates a unique <span className="font-mono">S1-XXXX</span> invitation code.
            </p>
            <div>
              <Label htmlFor="wp-title">Title to watch</Label>
              <select
                id="wp-title"
                value={selectedTitleId}
                onChange={(e) => setSelectedTitleId(e.target.value)}
                className="w-full h-10 px-3 rounded-md bg-[#111115] border border-white/[0.12] text-sm text-[#F5F5F7]"
              >
                {catalog.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.language} · {t.requiredTier})
                  </option>
                ))}
              </select>
            </div>
            <Button onClick={handleCreate} disabled={busy || !selectedTitleId}>
              <Video className="w-4 h-4" />
              <span>{busy ? 'Creating...' : 'Create Watch Party'}</span>
            </Button>
          </div>

          <form onSubmit={handleJoin} className="border border-white/[0.08] bg-[#141418] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#F5F5F7]">Join with Invite Code</h2>
            <p className="text-xs text-[#A4A4B2]">
              Enter a code shared by the host. You can also test multi-user sync by opening StreamOne in another browser tab with a second account.
            </p>
            <div>
              <Label htmlFor="wp-code">Invitation code</Label>
              <Input
                id="wp-code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="S1-ABCD"
                className="font-mono tracking-wider uppercase"
              />
            </div>
            <Button type="submit" variant="outline" disabled={busy || !joinCode.trim()}>
              <span>{busy ? 'Checking access...' : 'Join Watch Party'}</span>
            </Button>
          </form>
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Synchronized Player Panel */}
          <div className="lg:col-span-2 space-y-4">
            <div className="relative aspect-video rounded-lg overflow-hidden border border-white/[0.1] bg-[#0B0B0D]">
              {roomTitle && (
                <PosterArt title={roomTitle} variant="backdrop" className="w-full h-full opacity-55" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/25 p-6 flex flex-col justify-between">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono uppercase tracking-wider text-[#D4A95A]">
                    {room.playbackState === 'PLAYING' ? 'Synced Playback · Playing' : 'Synced Playback · Paused'}
                  </span>
                  <span className="text-[#D1D1DA]">
                    {connected ? 'Live stream connected' : 'Reconnecting...'}
                  </span>
                </div>

                <div className="space-y-3">
                  <div>
                    <h2 className="font-display text-2xl md:text-3xl font-semibold text-white">
                      {room.titleName}
                    </h2>
                    <p className="text-xs text-[#A4A4B2] mt-1">
                      Host: {room.hostName} {isHost ? '(You control play, pause, and seek)' : '(Host controls playback sync)'}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <input
                      type="range"
                      min={0}
                      max={Math.max(300, (roomTitle?.durationMinutes || 90) * 60)}
                      value={displayPos}
                      disabled={!isHost}
                      onChange={(e) => setDisplayPos(Number(e.target.value))}
                      onMouseUp={(e) => isHost && handleControl('SEEK', Number((e.target as HTMLInputElement).value))}
                      onTouchEnd={(e) => isHost && handleControl('SEEK', Number((e.target as HTMLInputElement).value))}
                      aria-label="Synchronized playback timeline"
                      className="w-full accent-[#E13C40] disabled:opacity-60"
                    />
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          disabled={!isHost}
                          onClick={() => handleControl(room.playbackState === 'PLAYING' ? 'PAUSE' : 'PLAY', displayPos)}
                        >
                          {room.playbackState === 'PLAYING' ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              <span>Pause All</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              <span>Play All</span>
                            </>
                          )}
                        </Button>
                        {isHost && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleControl('SEEK', Math.min(3600, displayPos + 30))}
                          >
                            +30s
                          </Button>
                        )}
                      </div>
                      <span className="font-mono text-xs text-white/80 tabular-nums">
                        {formatTime(displayPos)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Participants Strip */}
            <div className="border border-white/[0.08] bg-[#141418] rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono uppercase tracking-wider text-[#71717E]">
                  Participants ({room.participants.length})
                </h3>
                <span className="text-xs text-[#A4A4B2]">
                  Invite Code: <strong className="font-mono text-[#F5F5F7]">{room.code}</strong>
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {room.participants.map((p) => (
                  <div
                    key={`${p.accountId}-${p.profileId}`}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-white/[0.08] bg-[#111115] text-xs text-[#F5F5F7]"
                  >
                    <span>{p.name}</span>
                    {p.isHost && <Crown className="w-3.5 h-3.5 text-[#D4A95A]" aria-label="Host" />}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Live Chat Panel */}
          <div className="flex flex-col border border-white/[0.08] bg-[#141418] rounded-lg overflow-hidden h-[460px] lg:h-auto">
            <div className="px-4 py-3 border-b border-white/[0.08]">
              <h3 className="font-display text-sm font-semibold text-[#F5F5F7]">Party Chat</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {room.messages.map((m) => (
                <div
                  key={m.id}
                  className={
                    m.isSystem
                      ? 'text-[11px] text-[#71717E] text-center py-1'
                      : 'space-y-0.5 text-sm'
                  }
                >
                  {!m.isSystem && (
                    <p className="text-[11px] font-medium text-[#D4A95A]">{m.senderName}</p>
                  )}
                  <p className={m.isSystem ? '' : 'text-[#D1D1DA] leading-snug break-words'}>
                    {m.text}
                  </p>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
            <form onSubmit={handleSendChat} className="p-3 border-t border-white/[0.08] flex gap-2">
              <Input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Say something..."
                className="flex-1 h-9 text-xs"
              />
              <Button type="submit" size="sm" disabled={!chatText.trim()} aria-label="Send message">
                <Send className="w-3.5 h-3.5" />
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
