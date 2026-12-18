/**
 * Settings for the production build (`ng build`).
 * `n8nUrl` is the webhook address of the n8n Cloud instance (the workflows in `n8n/` have to be published there).
 * The Supabase key is the public "publishable" key, it can only read recipes (see supabase/schema.sql).
 */
export const environment = {
  n8nUrl: 'https://bilal-cuisine.app.n8n.cloud/webhook',
  supabaseUrl: 'https://mhzdookyjnrjwsmwrzgg.supabase.co',
  supabaseKey: 'sb_publishable_8bl0w9XkuvWMtg80q8DKdQ_Zmvqa5IZ',
};
