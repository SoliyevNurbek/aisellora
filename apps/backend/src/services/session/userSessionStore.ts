import { env } from "../../config/env";
import type { Session } from "../ai/types";

const SESSION_TTL_MS = env.ORDER_SESSION_TIMEOUT_MINUTES * 60 * 1000;

function buildKey(userId: string, sellerId: string) {
  return `${sellerId}:${userId}`;
}

class UserSessionStore {
  private readonly store = new Map<string, Session>();

  getOrCreate(userId: string, sellerId: string) {
    this.clearExpired();

    const key = buildKey(userId, sellerId);
    const existing = this.store.get(key);

    if (existing) {
      existing.updatedAt = Date.now();
      return existing;
    }

    const session: Session = {
      userId,
      sellerId,
      preferences: [],
      selectedProducts: [],
      state: "IDLE",
      updatedAt: Date.now(),
      language: "uz",
    };

    this.store.set(key, session);
    return session;
  }

  save(session: Session) {
    session.updatedAt = Date.now();
    this.store.set(buildKey(session.userId, session.sellerId), session);
    return session;
  }

  clear(userId: string, sellerId: string) {
    this.store.delete(buildKey(userId, sellerId));
  }

  private clearExpired() {
    const now = Date.now();

    for (const [key, session] of this.store.entries()) {
      if (now - session.updatedAt > SESSION_TTL_MS) {
        this.store.delete(key);
      }
    }
  }
}

export const userSessionStore = new UserSessionStore();
export { SESSION_TTL_MS };
