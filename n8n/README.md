# n8n workflows

Two workflows are exported here. Import them into n8n Cloud (**Workflows → Import from File**).

| File | Purpose |
|---|---|
| `generate-recipes.workflow.json` | `POST /webhook/generate-recipes` creates 3 recipes, `GET /webhook/quota` returns the remaining quota |
| `error-notification.workflow.json` | Sends an email when the main workflow fails (set as its error workflow) |

The JSON contract of both endpoints is in [`docs/api-contract.md`](../docs/api-contract.md).
No secrets are stored in these files: keys live in n8n credentials only.

## What the main workflow does

```
Webhook -> validate + rate limit -> read today's usage (Supabase) -> check IP and system quota
        -> build Gemini request -> call Gemini -> check the answer (retry once) -> save 3 recipes
        -> count the generation -> respond
```

- **Validation:** same rules as the frontend (1 to 30 ingredients, units, 1 to 12 portions, 1 to 3 helpers, ...).
  Ingredient names only allow letters, numbers and simple punctuation, so they cannot carry instructions to the AI.
- **Model:** `gemini-3.1-flash-lite` (constant `model` in the first Code node). Google retires models over time:
  a 404 "no longer available" means the name has to be changed. Available names: `GET https://generativelanguage.googleapis.com/v1beta/models`.
- **Rate limit:** at most 5 requests per IP per minute (`RATE_LIMITED`).
- **Quota:** 3 generations per IP and day, 12 for the whole system (UTC day). Both are constants in the first Code node.
- **AI check:** exactly 3 recipes, at least 70% of the ingredients used, at most 3 extra ingredients, valid units,
  helpers 1..n each with a step, time fits the category. Nutrition percentages are calculated, not trusted.
  An invalid answer is sent back to Gemini once with the reason; after that the user gets `AI_ERROR`.
- **Errors:** every error answers with the shape from the contract. Database or network problems answer with
  `INTERNAL_ERROR` first and then fail the execution, so the error workflow sends the email.

## Setup

1. **Supabase:** run [`supabase/schema.sql`](../supabase/schema.sql) in the SQL editor (also adds `increment_quota`).
2. **Credentials** (n8n: Credentials → Create):
   - **Supabase service key**: type *Custom Auth*, JSON:
     `{ "headers": { "apikey": "<secret / service_role key>" } }`
   - **Gemini API key**: type *Header Auth*, name `x-goog-api-key`, value = the key from Google AI Studio.
   - **SMTP for error emails**: type *SMTP* (for example your mail provider's SMTP settings).
3. **Import** both workflows. Open the nodes `Get today's usage`, `Get usage for quota`, `Save recipes`,
   `Count generation` and select *Supabase service key*; open `Call Gemini` and select *Gemini API key*;
   open `Send error email` in the error workflow and select the SMTP credential and set the two addresses.
4. In the main workflow: **Settings → Error workflow** → choose *Code a Cuisine - Error notification*.
5. **Publish** (activate) the main workflow. The production URLs are
   `https://<your-instance>.app.n8n.cloud/webhook/generate-recipes` and `.../webhook/quota`.

## Test

```bash
curl -X POST "https://<your-instance>.app.n8n.cloud/webhook/generate-recipes" \
  -H "Content-Type: application/json" \
  -d '{"ingredients":[{"name":"Tomato","amount":400,"unit":"g"},{"name":"Egg","amount":4,"unit":"pcs"}],"portions":2,"timeCategory":"quick","cuisine":"italian","diet":"none","helpers":1}'

curl "https://<your-instance>.app.n8n.cloud/webhook/quota"
```
