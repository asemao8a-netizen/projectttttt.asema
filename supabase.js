
import { createClient } from "@supabase/supabase-js";

/**
 * SUPABASE CONFIGURATION
 *
 * These values are read from the Vite environment.
 * Never put your Supabase service_role key in frontend code.
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim();

const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

/**
 * Validate the Supabase project URL.
 */
function isValidSupabaseUrl(value) {
  if (!value) return false;

  try {
    const parsedUrl = new URL(value);

    return (
      parsedUrl.protocol === "https:" &&
      parsedUrl.hostname.endsWith(".supabase.co")
    );
  } catch {
    return false;
  }
}

/**
 * Check whether the required credentials exist.
 */
export const isSupabaseConfigured =
  isValidSupabaseUrl(SUPABASE_URL) &&
  Boolean(SUPABASE_ANON_KEY) &&
  SUPABASE_ANON_KEY !== "YOUR_SUPABASE_ANON_KEY";

/**
 * Create the Supabase client.
 *
 * The client is null until valid project credentials
 * are added to the environment configuration.
 */
export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        flowType: "pkce"
      },

      global: {
        headers: {
          "X-Application-Name": "Evergreen-School-Library"
        }
      },

      db: {
        schema: "public"
      },

      realtime: {
        params: {
          eventsPerSecond: 10
        }
      }
    })
  : null;

/**
 * Check the database connection.
 */
export async function checkSupabaseConnection() {
  if (!supabase) {
    return {
      connected: false,
      message: "Supabase credentials have not been configured."
    };
  }

  try {
    const { error } = await supabase
      .from("profiles")
      .select("id")
      .limit(1);

    if (error) {
      return {
        connected: false,
        message: error.message
      };
    }

    return {
      connected: true,
      message: "Successfully connected to Supabase."
    };
  } catch (error) {
    return {
      connected: false,
      message: error.message || "Connection failed."
    };
  }
}

/**
 * Get the current authenticated user.
 */
export async function getCurrentUser() {
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getUser();

  if (error) {
    console.error("Unable to get current user:", error.message);
    return null;
  }

  return data.user;
}

/**
 * Sign out the current user.
 */
export async function signOutUser() {
  if (!supabase) {
    return {
      success: false,
      message: "Supabase is not configured."
    };
  }

  const { error } = await supabase.auth.signOut();

  if (error) {
    return {
      success: false,
      message: error.message
    };
  }

  return {
    success: true,
    message: "You have signed out successfully."
  };
}
