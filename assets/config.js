/* Kidzy Nutri Bites — connection settings.
   Both values below are PUBLIC by design (they ship to every visitor's
   browser). The database's Row Level Security rules are what keep data safe.
   Never put a "secret" or "service_role" key in this file. */
window.KIDZY_CONFIG = {
  // Supabase → Project Settings → Data API → Project URL, e.g. https://abcd1234.supabase.co
  supabaseUrl: '',
  // Supabase → Project Settings → API Keys → Publishable key (starts with sb_publishable_)
  publishableKey: '',
  // Short usernames for the /admin login, mapped to the admin's email address.
  // Example: { admin: 'you@example.com' }. The email is still the real account.
  usernames: {}
};
