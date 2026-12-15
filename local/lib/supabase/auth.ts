import { createClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";
import { createSupabaseServerClient } from "./server";

export type AuthenticatedRouteUser = {
  accessToken?: string;
  id: string;
};

export async function getAuthenticatedRouteUser(request: NextRequest): Promise<AuthenticatedRouteUser | null> {
  const bearerToken = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (bearerToken) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error("Supabase auth environment variables are not configured.");
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
    const { data, error } = await supabase.auth.getUser(bearerToken);

    if (error || !data.user) {
      return null;
    }

    return {
      accessToken: bearerToken,
      id: data.user.id
    };
  }

  const supabase = createSupabaseServerClient();
  const [{ data: userData, error }, { data: sessionData }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.auth.getSession()
  ]);

  if (error || !userData.user) {
    return null;
  }

  return {
    accessToken: sessionData.session?.access_token,
    id: userData.user.id
  };
}
