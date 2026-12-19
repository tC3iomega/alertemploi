import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  // Chemin interne uniquement (évite une redirection ouverte via `next=//autre-site`).
  const rawNext = searchParams.get('next') ?? '';
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/jobs/list/new';

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) console.error('OAuth callback error:', error.message);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Échec typique : lien de confirmation ouvert dans un autre navigateur/appareil que
  // l'inscription (le code PKCE n'y existe pas). L'email est déjà confirmé à ce stade.
  return NextResponse.redirect(`${origin}/auth/login?notice=confirmed`);
}
