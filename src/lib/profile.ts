// Deployment profiles. One codebase, three ways to run it, chosen by the server's own environment:
//   local     the default on a person's own computer: today's behaviour, setup page on localhost.
//   public    a hosted copy anyone can sign up to. Each signed-in person gets an empty, isolated workspace (RLS).
//   personal  a hosted copy for one owner. Only the user whose auth id is POCKETPLAN_OWNER_ID gets in.
// Fails closed: a hosted copy with no profile, an unknown profile, or a personal profile with no valid owner id
// serves nothing. Ownership comes only from the verified session (the JWT's sub), never from a form, a name,
// an email typed in, or anything the browser sends. Public and personal must use separate Supabase projects:
// separate auth, data, storage and callback allowlists. Session cookies are named per project, so they never mix.
// Pure, no imports: middleware (edge) and server code share it, and `node src/lib/profile.test.ts` runs it.

export type Profile = "local" | "public" | "personal";
export type ProfileState = { ok: true; profile: Profile; owner: string | null } | { ok: false; reason: string };
type Env = Record<string, string | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hostedEnv = (env: Env) => env.BROKE_HOSTED === "1" || !!env.VERCEL;

export function deployProfile(env: Env = process.env): ProfileState {
  const raw = env.POCKETPLAN_PROFILE?.trim();
  if (!raw) {
    if (hostedEnv(env)) return { ok: false, reason: "This hosted copy has no POCKETPLAN_PROFILE. Set it to public or personal." };
    return { ok: true, profile: "local", owner: null };
  }
  if (raw === "local") {
    if (hostedEnv(env)) return { ok: false, reason: "The local profile can't run on a hosted copy. Use public or personal." };
    return { ok: true, profile: "local", owner: null };
  }
  if (raw === "public") {
    if (env.POCKETPLAN_OWNER_ID) return { ok: false, reason: "A public copy can't have an owner. Remove POCKETPLAN_OWNER_ID, or use the personal profile." };
    return { ok: true, profile: "public", owner: null };
  }
  if (raw === "personal") {
    const owner = env.POCKETPLAN_OWNER_ID?.trim() ?? "";
    if (!UUID.test(owner)) return { ok: false, reason: "A personal copy needs POCKETPLAN_OWNER_ID: the owner's user id from Supabase, Authentication, Users." };
    return { ok: true, profile: "personal", owner: owner.toLowerCase() };
  }
  return { ok: false, reason: "POCKETPLAN_PROFILE must be local, public or personal." };
}

/** May this verified user id use this copy? Unknown configurations and missing ids are refused. */
export function userAllowed(state: ProfileState, userId: string | null | undefined) {
  if (!state.ok || !userId) return false;
  return state.profile !== "personal" || userId.toLowerCase() === state.owner;
}

/** Setup, the dev login and other this-computer tools exist only in the local profile. */
export const localTools = (state: ProfileState) => state.ok && state.profile === "local";

/** New accounts by email sign-in. Off for a personal copy (turn it off in Supabase too: Authentication, Sign In / Providers). */
export const signupsOpen = (state: ProfileState) => state.ok && state.profile !== "personal";
