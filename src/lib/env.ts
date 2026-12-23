export const REQUIRED_PUBLIC_ENV = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'NEXT_PUBLIC_APP_URL'] as const;
export const REQUIRED_SERVER_ENV = ['SUPABASE_SERVICE_ROLE_KEY'] as const;

export function missingEnv() {
  const missing: string[] = [];
  for (const key of REQUIRED_PUBLIC_ENV) if (!process.env[key]) missing.push(key);
  for (const key of REQUIRED_SERVER_ENV) if (!process.env[key]) missing.push(key);
  return missing;
}

export function envHealth() {
  return {
    app_url: Boolean(process.env.NEXT_PUBLIC_APP_URL),
    supabase_url: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    supabase_anon: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    supabase_service: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    ai: Boolean(process.env.DEEPSEEK_API_KEY),
    weather: true,
  };
}
