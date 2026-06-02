import crypto from 'node:crypto';

import type { Core } from '@strapi/strapi';
import jwt from 'jsonwebtoken';
import { RelyingParty } from 'openid';

type SteamProfile = {
  steamId: string;
  username: string;
  avatar: string;
  profileUrl: string;
};

import { isStaffRole, type UserRole } from '../../../utils/roles';

const AUTH_COOKIE = 'rodolflip_auth';
const OPENID_ENDPOINT = 'https://steamcommunity.com/openid';

function resolvePublicBackendUrl(strapi: Core.Strapi) {
  const envUrl =
    process.env.PUBLIC_BACKEND_URL || process.env.PUBLIC_URL || process.env.BACKEND_URL;
  if (envUrl) return envUrl.replace(/\/$/, '');

  const port = strapi.config.get('server.port', 1337);
  const protocol = process.env.NODE_ENV === 'production' ? 'https' : 'http';

  // Do not derive public URLs from server.host (can be 0.0.0.0).
  return `${protocol}://localhost:${port}`;
}

function resolveFrontendUrl() {
  return (process.env.FRONTEND_URL || 'http://localhost:8081').replace(/\/$/, '');
}

function resolveJwtSecret() {
  const secret = process.env.JWT_SECRET || process.env.APP_KEYS?.split(',')[0];
  if (!secret) {
    throw new Error('JWT secret is not configured');
  }
  return secret;
}

function isSecureCookie() {
  return process.env.NODE_ENV === 'production';
}

function parseSteamId(claimedIdentifier?: string) {
  const match = claimedIdentifier?.match(/\/id\/(\d+)$/);
  return match?.[1] ?? null;
}

async function fetchSteamProfile(steamId: string): Promise<SteamProfile> {
  const apiKey = process.env.STEAM_API_KEY;
  if (!apiKey) {
    throw new Error('STEAM_API_KEY is missing');
  }

  const url = new URL('https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/');
  url.searchParams.set('key', apiKey);
  url.searchParams.set('steamids', steamId);

  console.log('Steam profile URL:', url.toString());
  const response = await fetch(url.toString());
  const body = await response.text();
  console.log('Steam profile status:', response.status);
  console.log('Steam profile body:', body);

  if (!response.ok) {
    throw new Error(`Steam profile request failed (${response.status}): ${body}`);
  }
  let payload: any;
  try {
    payload = body ? JSON.parse(body) : null;
  } catch {
    throw new Error(`Steam profile response is not valid JSON (${response.status}): ${body}`);
  }
  const player = payload?.response?.players?.[0];
  if (!player) {
    throw new Error(`Steam user not found in response: ${body}`);
  }

  return {
    steamId,
    username: player.personaname || `Steam-${steamId}`,
    avatar: player.avatarfull || player.avatarmedium || player.avatar || '',
    profileUrl: player.profileurl || `https://steamcommunity.com/profiles/${steamId}`,
  };
}

function signToken(payload: object) {
  return jwt.sign(payload, resolveJwtSecret(), { expiresIn: '7d' });
}

function verifyToken(token: string) {
  return jwt.verify(token, resolveJwtSecret()) as { steamId: string };
}

function buildRp(strapi: Core.Strapi) {
  const baseUrl = resolvePublicBackendUrl(strapi);
  const callback = `${baseUrl}/api/auth/steam/callback`;
  return new RelyingParty(callback, baseUrl, true, false, []);
}

async function upsertSteamUser(strapi: Core.Strapi, profile: SteamProfile) {
  const existing = await strapi.db.query('api::user.user').findOne({
    where: { steamId: profile.steamId },
  });

  const now = new Date().toISOString();
  if (existing) {
    return strapi.db.query('api::user.user').update({
      where: { id: existing.id },
      data: {
        username: profile.username,
        avatar: profile.avatar,
        profileUrl: profile.profileUrl,
        lastLogin: now,
      },
    });
  }

  return strapi.db.query('api::user.user').create({
    data: {
      steamId: profile.steamId,
      username: profile.username,
      avatar: profile.avatar,
      profileUrl: profile.profileUrl,
      balance: 0,
      role: 'user',
      isBanned: false,
      isPageUser: false,
      lastLogin: now,
    },
  });
}

function serializeUser(user: any) {
  return {
    id: user.id,
    steamId: user.steamId,
    username: user.username,
    avatar: user.avatar || '',
    profileUrl: user.profileUrl || '',
    balance: Number(user.balance || 0),
    role: user.role || 'user',
    isBanned: Boolean(user.isBanned),
    isPageUser: Boolean(user.isPageUser),
    createdAt: user.createdAt,
    lastLogin: user.lastLogin,
  };
}

export default ({ strapi }: { strapi: Core.Strapi }) => ({
  async steamRedirectUrl() {
    const rp = buildRp(strapi);
    return await new Promise<string>((resolve, reject) => {
      rp.authenticate(OPENID_ENDPOINT, false, (error, authUrl) => {
        if (error || !authUrl) {
          reject(error || new Error('Steam OpenID URL unavailable'));
          return;
        }
        resolve(authUrl);
      });
    });
  },

  async verifySteamAssertion(currentUrl: string) {
    const rp = buildRp(strapi);
    return await new Promise<{ steamId: string }>((resolve, reject) => {
      rp.verifyAssertion(currentUrl, (error, result) => {
        if (error || !result?.authenticated) {
          reject(error || new Error('Steam authentication failed'));
          return;
        }
        const steamId = parseSteamId(result.claimedIdentifier);
        if (!steamId) {
          reject(new Error('Could not parse Steam ID'));
          return;
        }
        resolve({ steamId });
      });
    });
  },

  async createOrUpdateFromSteam(steamId: string) {
    const profile = await fetchSteamProfile(steamId);
    const user = await upsertSteamUser(strapi, profile);
    return user;
  },

  issueAuthCookie(ctx: any, steamId: string) {
    const token = signToken({
      steamId,
      nonce: crypto.randomUUID(),
    });
    ctx.cookies.set(AUTH_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecureCookie(),
      maxAge: 7 * 24 * 60 * 60 * 1000,
      overwrite: true,
    });
  },

  clearAuthCookie(ctx: any) {
    ctx.cookies.set(AUTH_COOKIE, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecureCookie(),
      maxAge: 0,
      overwrite: true,
    });
  },

  getFrontendUrl() {
    return resolveFrontendUrl();
  },

  async getCurrentUser(ctx: any) {
    const token = ctx.cookies.get(AUTH_COOKIE);
    if (!token) return null;

    const payload = verifyToken(token);
    if (!payload?.steamId) return null;

    const user = await strapi.db.query('api::user.user').findOne({
      where: { steamId: payload.steamId },
    });
    if (!user) return null;

    return serializeUser(user);
  },

  async requireAuthenticatedUser(ctx: any) {
    const token = ctx.cookies.get(AUTH_COOKIE);
    if (!token) return null;

    const payload = verifyToken(token);
    if (!payload?.steamId) return null;

    return await strapi.db.query('api::user.user').findOne({
      where: { steamId: payload.steamId },
    });
  },

  async requireStaffUser(ctx: any) {
    const user = await this.requireAuthenticatedUser(ctx);
    if (!user || !isStaffRole(user.role)) return null;
    return user;
  },

  async requireSuperAdminUser(ctx: any) {
    const user = await this.requireAuthenticatedUser(ctx);
    if (!user || user.role !== 'super_admin') return null;
    return user;
  },

  /** @deprecated Use requireStaffUser */
  async requireAdminUser(ctx: any) {
    return this.requireStaffUser(ctx);
  },

  async listUsers() {
    const users = await strapi.db.query('api::user.user').findMany({
      orderBy: { createdAt: 'desc' },
    });
    return users.map(serializeUser);
  },

  async setUserBalance(userId: number, balance: number) {
    const user = await strapi.db.query('api::user.user').findOne({
      where: { id: userId },
    });
    if (!user) return null;
    const next = Math.max(0, balance);
    const updated = await strapi.db.query('api::user.user').update({
      where: { id: userId },
      data: { balance: next },
    });
    return serializeUser(updated);
  },

  async updateUserBalance(userId: number, amount: number) {
    const user = await strapi.db.query('api::user.user').findOne({
      where: { id: userId },
    });
    if (!user) return null;
    const current = Number(user.balance || 0);
    const next = Math.max(0, current + amount);
    const updated = await strapi.db.query('api::user.user').update({
      where: { id: userId },
      data: { balance: next },
    });
    return serializeUser(updated);
  },

  async updateUserRole(userId: number, role: UserRole) {
    const updated = await strapi.db.query('api::user.user').update({
      where: { id: userId },
      data: { role },
    });
    return serializeUser(updated);
  },

  async setUserBanned(userId: number, isBanned: boolean) {
    const updated = await strapi.db.query('api::user.user').update({
      where: { id: userId },
      data: { isBanned },
    });
    return serializeUser(updated);
  },

  async setUserPageUser(userId: number, isPageUser: boolean) {
    const updated = await strapi.db.query('api::user.user').update({
      where: { id: userId },
      data: { isPageUser },
    });
    return serializeUser(updated);
  },
});
