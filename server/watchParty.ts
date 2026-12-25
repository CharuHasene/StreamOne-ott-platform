import crypto from 'crypto';
import type { Response } from 'express';
import type { WatchPartyMessage, WatchPartyParticipant, WatchPartyRoom } from '../shared/types';

class WatchPartyManager {
  private rooms = new Map<string, WatchPartyRoom>();
  private clients = new Map<string, Set<Response>>();

  private generateCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += chars[crypto.randomInt(0, chars.length)];
    }
    return `S1-${suffix}`;
  }

  public createRoom(opts: {
    titleId: string;
    titleName: string;
    episodeId?: string;
    host: WatchPartyParticipant;
  }): WatchPartyRoom {
    let code = this.generateCode();
    while (this.rooms.has(code)) code = this.generateCode();

    const room: WatchPartyRoom = {
      code,
      titleId: opts.titleId,
      titleName: opts.titleName,
      episodeId: opts.episodeId,
      hostAccountId: opts.host.accountId,
      hostName: opts.host.name,
      playbackState: 'PAUSED',
      positionSeconds: 0,
      updatedAt: new Date().toISOString(),
      participants: [{ ...opts.host, isHost: true }],
      messages: [
        {
          id: `msg_${crypto.randomBytes(4).toString('hex')}`,
          senderName: 'StreamOne',
          senderId: 'system',
          text: `${opts.host.name} created watch party ${code} for "${opts.titleName}".`,
          createdAt: new Date().toISOString(),
          isSystem: true,
        },
      ],
    };
    this.rooms.set(code, room);
    return room;
  }

  public getRoom(code: string): WatchPartyRoom | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  public listRoomsForAccount(accountId: string): WatchPartyRoom[] {
    const out: WatchPartyRoom[] = [];
    for (const room of this.rooms.values()) {
      if (room.participants.some((p) => p.accountId === accountId)) {
        out.push(room);
      }
    }
    return out;
  }

  public joinRoom(code: string, participant: WatchPartyParticipant): WatchPartyRoom | null {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return null;

    // Idempotent join check
    if (!room.participants.some((p) => p.accountId === participant.accountId && p.profileId === participant.profileId)) {
      room.participants.push({ ...participant, isHost: room.hostAccountId === participant.accountId });
      room.messages.push({
        id: `msg_${crypto.randomBytes(4).toString('hex')}`,
        senderName: 'StreamOne',
        senderId: 'system',
        text: `${participant.name} joined the watch party.`,
        createdAt: new Date().toISOString(),
        isSystem: true,
      });
      room.updatedAt = new Date().toISOString();
      this.broadcast(room.code, 'room:update', room);
    }
    return room;
  }

  public leaveRoom(code: string, accountId: string, name: string): WatchPartyRoom | null {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return null;
    room.participants = room.participants.filter((p) => p.accountId !== accountId);
    room.messages.push({
      id: `msg_${crypto.randomBytes(4).toString('hex')}`,
      senderName: 'StreamOne',
      senderId: 'system',
      text: `${name} left the watch party.`,
      createdAt: new Date().toISOString(),
      isSystem: true,
    });
    if (room.participants.length === 0) {
      this.rooms.delete(room.code);
      this.clients.delete(room.code);
      return null;
    }
    if (room.hostAccountId === accountId) {
      room.participants[0].isHost = true;
      room.hostAccountId = room.participants[0].accountId;
      room.hostName = room.participants[0].name;
    }
    room.updatedAt = new Date().toISOString();
    this.broadcast(room.code, 'room:update', room);
    return room;
  }

  public controlPlayback(
    code: string,
    actorAccountId: string,
    action: 'PLAY' | 'PAUSE' | 'SEEK',
    positionSeconds: number
  ): { room?: WatchPartyRoom; error?: string; status?: number } {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return { error: 'Watch party room not found.', status: 404 };
    if (room.hostAccountId !== actorAccountId) {
      return { error: 'Only the host can control synchronized playback.', status: 403 };
    }
    if (action === 'PLAY') room.playbackState = 'PLAYING';
    if (action === 'PAUSE') room.playbackState = 'PAUSED';
    room.positionSeconds = Math.max(0, Math.round(positionSeconds));
    room.updatedAt = new Date().toISOString();
    this.broadcast(room.code, 'playback:sync', {
      playbackState: room.playbackState,
      positionSeconds: room.positionSeconds,
      updatedAt: room.updatedAt,
    });
    return { room };
  }

  public addMessage(code: string, senderId: string, senderName: string, text: string): WatchPartyMessage | null {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return null;
    const clean = text.trim().slice(0, 400);
    if (!clean) return null;
    const msg: WatchPartyMessage = {
      id: `msg_${crypto.randomBytes(4).toString('hex')}`,
      senderId,
      senderName,
      text: clean,
      createdAt: new Date().toISOString(),
    };
    room.messages.push(msg);
    if (room.messages.length > 100) room.messages = room.messages.slice(-100);
    room.updatedAt = new Date().toISOString();
    this.broadcast(room.code, 'chat:message', msg);
    return msg;
  }

  public subscribe(code: string, res: Response): () => void {
    const key = code.toUpperCase();
    let set = this.clients.get(key);
    if (!set) {
      set = new Set();
      this.clients.set(key, set);
    }
    set.add(res);
    return () => {
      set?.delete(res);
      if (set && set.size === 0) this.clients.delete(key);
    };
  }

  private broadcast(code: string, event: string, data: unknown): void {
    const set = this.clients.get(code.toUpperCase());
    if (!set) return;
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of set) {
      try {
        res.write(payload);
      } catch {
        // Ignore broken sockets; cleanup fires on req.close
      }
    }
  }
}

export const watchParty = new WatchPartyManager();
