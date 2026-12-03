/**
 * Settings for the production build (`ng build`).
 * Replace `n8nUrl` with the production webhook address of your n8n Cloud instance before deploying.
 * The Supabase key is the public "publishable" key, it can only read recipes (see supabase/schema.sql).
 */
export const environment = {
  n8nUrl: 'https://YOUR-INSTANCE.app.n8n.cloud/webhook',
  supabaseUrl: 'https://mhzdookyjnrjwsmwrzgg.supabase.co',
  supabaseKey: 'sb_publishable_8bl0w9XkuvWMtg80q8DKdQ_Zmvqa5IZ',
};
