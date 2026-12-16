import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Share links and portfolios (docs/PLAN.md routes `/d/[slug]`, `/u/[username]`).
 *
 * A design's link is a random slug that is kept when the link is turned off,
 * so turning it back on restores the same address. Showing a design on the
 * portfolio needs the link to be on (the database enforces this too).
 */

export const SHARE_SLUG_LENGTH = 16;
const SLUG_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
/** Postgres "unique_violation". */
const DUPLICATE_KEY = "23505";

/** A random, unguessable slug (about 95 bits). */
export function createShareSlug(
  fill: (bytes: Uint8Array) => Uint8Array = (bytes) => crypto.getRandomValues(bytes),
): string {
  // 248 is the largest multiple of 62 below 256: rejecting bytes above it
  // keeps every character equally likely.
  const limit = 256 - (256 % SLUG_ALPHABET.length);
  let slug = "";
  while (slug.length < SHARE_SLUG_LENGTH) {
    for (const byte of fill(new Uint8Array(SHARE_SLUG_LENGTH * 2))) {
      if (byte < limit) slug += SLUG_ALPHABET[byte % SLUG_ALPHABET.length];
      if (slug.length === SHARE_SLUG_LENGTH) break;
    }
  }
  return slug;
}

export function shareUrl(origin: string, slug: string): string {
  return `${origin}/d/${slug}`;
}

export function portfolioUrl(origin: string, username: string): string {
  return `${origin}/u/${username}`;
}

export interface ShareSettings {
  isPublic: boolean;
  inPortfolio: boolean;
  slug: string | null;
}

/** Applies a change while keeping the rules: a portfolio design is always shared. */
export function nextShareSettings(
  current: ShareSettings,
  change: Partial<Pick<ShareSettings, "isPublic" | "inPortfolio">>,
  newSlug: () => string = createShareSlug,
): ShareSettings {
  let isPublic = change.isPublic ?? current.isPublic;
  let inPortfolio = change.inPortfolio ?? current.inPortfolio;
  if (change.inPortfolio === true) isPublic = true;
  if (!isPublic) inPortfolio = false;
  const slug = current.slug ?? (isPublic ? newSlug() : null);
  return { isPublic, inPortfolio, slug };
}

interface ShareRow {
  is_public: boolean;
  in_portfolio: boolean;
  share_slug: string | null;
}

const toSettings = (row: ShareRow): ShareSettings => ({
  isPublic: row.is_public,
  inPortfolio: row.in_portfolio,
  slug: row.share_slug,
});

export async function loadShareSettings(
  supabase: SupabaseClient,
  projectId: string,
): Promise<ShareSettings | null> {
  const { data, error } = await supabase
    .from("projects")
    .select("is_public, in_portfolio, share_slug")
    .eq("id", projectId)
    .maybeSingle<ShareRow>();
  if (error) throw error;
  return data ? toSettings(data) : null;
}

export async function updateShareSettings(
  supabase: SupabaseClient,
  projectId: string,
  current: ShareSettings,
  change: Partial<Pick<ShareSettings, "isPublic" | "inPortfolio">>,
): Promise<ShareSettings> {
  // A new slug could, very rarely, already be taken: try another one.
  for (let attempt = 0; ; attempt++) {
    const next = nextShareSettings(current, change);
    const { data, error } = await supabase
      .from("projects")
      .update({
        is_public: next.isPublic,
        in_portfolio: next.inPortfolio,
        share_slug: next.slug,
      })
      .eq("id", projectId)
      .select("is_public, in_portfolio, share_slug")
      .single<ShareRow>();
    if (!error) return toSettings(data);
    if (error.code !== DUPLICATE_KEY || current.slug || attempt >= 2) throw error;
  }
}

// ---------------------------------------------------------------------------
// Public pages
// ---------------------------------------------------------------------------

export interface SharedDesign {
  id: string;
  ownerId: string;
  title: string;
  document: unknown;
  updatedAt: string;
  ownerName: string | null;
  ownerUsername: string | null;
  inPortfolio: boolean;
}

interface SharedDesignRow {
  id: string;
  owner_id: string;
  title: string;
  document: unknown;
  updated_at: string;
  owner_name: string | null;
  owner_username: string | null;
  in_portfolio: boolean;
}

/** The design behind a share link, or null when the link is off or unknown. */
export async function getSharedDesign(
  supabase: SupabaseClient,
  slug: string,
): Promise<SharedDesign | null> {
  const { data, error } = await supabase.rpc("get_shared_design", { slug });
  if (error) throw error;
  const row = ((data ?? []) as SharedDesignRow[])[0];
  if (!row) return null;
  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    document: row.document,
    updatedAt: row.updated_at,
    ownerName: row.owner_name,
    ownerUsername: row.owner_username,
    inPortfolio: row.in_portfolio,
  };
}

export interface Portfolio {
  ownerName: string | null;
  username: string;
  designs: Array<{
    title: string;
    slug: string;
    thumbnailPath: string | null;
    updatedAt: string;
  }>;
}

interface PortfolioRow {
  owner_name: string | null;
  owner_username: string;
  title: string | null;
  share_slug: string | null;
  thumbnail_path: string | null;
  updated_at: string | null;
}

/** A portfolio by username, or null when nobody has that username. */
export async function getPortfolio(
  supabase: SupabaseClient,
  username: string,
): Promise<Portfolio | null> {
  const { data: result, error } = await supabase.rpc("get_portfolio", { username });
  if (error) throw error;
  const data = (result ?? []) as PortfolioRow[];
  if (data.length === 0) return null;
  return {
    ownerName: data[0].owner_name,
    username: data[0].owner_username,
    // A user without portfolio designs comes back as one row with no design.
    designs: data.flatMap((row) =>
      row.share_slug && row.title && row.updated_at
        ? [
            {
              title: row.title,
              slug: row.share_slug,
              thumbnailPath: row.thumbnail_path,
              updatedAt: row.updated_at,
            },
          ]
        : [],
    ),
  };
}

/** Whether a slug looks like one YUME makes (saves a request for junk URLs). */
export function isShareSlug(value: string): boolean {
  return /^[A-Za-z0-9]{12,32}$/.test(value);
}
