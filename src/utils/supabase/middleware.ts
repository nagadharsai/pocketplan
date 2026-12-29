import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { deployProfile, localTools, userAllowed } from "@/lib/profile";

// Same rule as lib/setup.ts isSet (kept inline: middleware can't import server-only code).
const isSet = (v?: string) => !!v && !/^your[_-]|your-project|YOUR-PASSWORD/.test(v);
const toSetup = (request: NextRequest) => {
  const url = request.nextUrl.clone();
  url.pathname = "/setup";
  url.search = "";
  return NextResponse.redirect(url);
};

const closed = (status: number, text: string) =>
  new NextResponse(text, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isSetupPath = path.startsWith("/setup") || path.startsWith("/api/setup");
  // Deployment profile (lib/profile.ts). An unknown or incomplete configuration serves nothing at all.
  const state = deployProfile();
  if (!state.ok) return closed(503, `PocketPlan isn't configured. ${state.reason}`);
  // Setup and the dev login are tools for a person's own computer. A hosted copy has neither.
  if (!localTools(state) && (isSetupPath || path.startsWith("/auth/dev"))) return closed(404, "Not found");
  const supabaseReady =
    isSet(process.env.NEXT_PUBLIC_SUPABASE_URL) && isSet(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) && isSet(process.env.SUPABASE_SERVICE_ROLE_KEY);
  // Without Supabase nobody can sign in. On a computer that means the setup checklist; hosted, nothing is served.
  if (!supabaseReady) {
    if (!localTools(state)) return closed(503, "PocketPlan isn't configured. Its database keys are missing.");
    return isSetupPath ? NextResponse.next({ request }) : toSetup(request);
  }

  // The app layout reads the path (it has no other way to) to let /accounts/add through during onboarding.
  request.headers.set("x-path", path);
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // Refreshes the auth token when it's due; without this call sessions expire. getClaims checks the JWT against
  // the project's ES256 public key locally (cached JWKS), so most requests skip a round trip to Supabase Auth.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims?.sub ? data.claims : null;
  // Personal copy: a valid session for anyone but the owner is signed out here, on every page and API call.
  if (user && !userAllowed(state, user.sub)) {
    const api = path.startsWith("/api/");
    const out = api ? NextResponse.json({ error: "This PocketPlan is private." }, { status: 403 }) : NextResponse.redirect(new URL("/login?error=private", request.url));
    request.cookies.getAll().filter((c) => c.name.startsWith("sb-")).forEach((c) => out.cookies.set(c.name, "", { maxAge: 0, path: "/" }));
    out.headers.set("cache-control", "no-store");
    return out;
  }
  // The setup page and its API check access themselves (signed in, or localhost in dev).
  if (isSetupPath) return response;
  if (!user && !path.startsWith("/login") && !path.startsWith("/auth")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    // Keep the cookie changes getClaims made: a sign-in Supabase no longer accepts gets cleared here, not resent forever.
    const to = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => to.cookies.set(c));
    return to;
  }
  return response;
}
