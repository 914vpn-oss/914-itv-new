import type { User } from '@supabase/supabase-js';

// Only call after auth.getUser has verified the access token with Supabase.
export function isPanelOwner(user: User): boolean {
  const id = process.env.PANEL_OWNER_USER_ID?.trim();
  if (id) return user.id === id;
  const email = process.env.PANEL_OWNER_EMAIL?.trim().toLowerCase();
  if (email) return Boolean(user.email_confirmed_at && user.email?.toLowerCase() === email);
  const legacyId = process.env.BESTPANEL_OWNER_USER_ID?.trim();
  return Boolean(legacyId && user.id === legacyId);
}
