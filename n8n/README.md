# n8n workflows

Two workflows are exported here. Import them into n8n Cloud (**Workflows → Import from File**).

| File | Purpose |
|---|---|
| `generate-recipes.workflow.json` | `POST /webhook/generate-recipes` creates 3 recipes, `GET /webhook/quota` returns the remaining quota |
| `error-notification.workflow.json` | Sends an email when the main workflow fails (set as its error workflow) |

The JSON contract of both endpoints is in [`docs/api-contract.md`](../docs/api-contract.md).
No secrets are stored in these files: keys live in n8n credentials only.

The workflows use ready-made n8n nodes only (no Code nodes). Every node has a descriptive name and a note
(open the node and read the **Notes** field).

## What the main workflow does

```
Webhook -> Prepare request -> Request valid? -> Get today's usage (Supabase) -> Calculate quota -> Quota left?
        -> Create recipes with AI (Basic LLM Chain + Gemini model + Structured Output Parser)
        -> Split recipes -> Create recipe id -> Calculate nutrition -> Build recipe
        -> Save recipe (Supabase) -> Collect saved recipes -> Count generation -> Respond with recipes
```

| Step | Node type |
|---|---|
| Settings, clean input, nutrition and recipe shape | **Edit Fields (Set)** |
| Validation, "usage loaded?", "quota left?" | **If** |
| AI call | **Basic LLM Chain** with **Google Gemini Chat Model** and **Structured Output Parser** |
| One item per recipe, recipe id | **Split Out**, **Crypto** (UUID) |
| Database | **Supabase** (read usage, create rows) |
| Answers | **Respond to Webhook** (one per case: success, invalid request, quota exceeded, AI error, internal error) |

- **Settings:** the node `Prepare request` holds the limits (`limitPerIp` 3, `limitGlobal` 12), the Gemini model name
  and the Supabase address. The node `Prepare quota request` of the `quota` route has the same two limits (keep them equal).
- **Validation:** same rules as the frontend (1 to 30 ingredients, units, 1 to 12 portions, 1 to 3 helpers, ...).
  Ingredient names only allow letters, numbers and simple punctuation, so they cannot carry instructions to the AI.
- **Model:** `models/gemini-3.1-flash-lite`. Google retires models over time: a 404 "no longer available" means the name
  in `Prepare request` has to be changed. Available names: `GET https://generativelanguage.googleapis.com/v1beta/models`.
- **Quota:** 3 generations per IP and day, 12 for the whole system (UTC day).
- **AI answer:** the **Structured Output Parser** defines exactly 3 recipes with ingredients, steps and nutrition.
  A wrong answer is sent back to the AI once to repair it (auto-fix); if it is still wrong the app gets `AI_ERROR`
  and nothing is saved. Nutrition percentages are calculated, not trusted.
- **Errors:** every error answers with the shape from the contract. Database or network problems answer with
  `INTERNAL_ERROR` first and then fail the execution, so the error workflow sends the email.
- **One HTTP request:** `Count generation` calls the database function `increment_quota`. The Supabase node cannot call
  functions, and the function adds the number in one safe step.

## Setup

1. **Supabase:** run [`supabase/schema.sql`](../supabase/schema.sql) in the SQL editor (also adds `increment_quota`).
2. **Credentials** (n8n: Credentials → Create):
   - **Supabase service key**: type *Supabase API*, **Host** = the project URL
     (`https://<project>.supabase.co`), **Service Role Secret** = the `service_role` / secret key.
   - **Google Gemini API key**: type *Google Gemini(PaLM) Api*, **API Key** = the key from Google AI Studio.
   - **SMTP for error emails**: type *SMTP* (for example your mail provider's SMTP settings).
3. **Import** both workflows. Open the nodes `Get today's usage`, `Get usage for quota`, `Save recipe` and
   `Count generation` and select *Supabase service key*; open `Gemini model` and select *Google Gemini API key*;
   open `Send error email` in the error workflow and select the SMTP credential and set the two addresses.
   In `Prepare request` check the Supabase address.
4. In the main workflow: **Settings → Error workflow** → choose *Code a Cuisine - Error notification*.
5. **Publish** the main workflow. The production URLs are
   `https://<your-instance>.app.n8n.cloud/webhook/generate-recipes` and `.../webhook/quota`.

## Test

```bash
curl -X POST "https://<your-instance>.app.n8n.cloud/webhook/generate-recipes" \
  -H "Content-Type: application/json" \
  -d '{"ingredients":[{"name":"Tomato","amount":400,"unit":"g"},{"name":"Egg","amount":4,"unit":"pcs"}],"portions":2,"timeCategory":"quick","cuisine":"italian","diet":"none","helpers":1}'

curl "https://<your-instance>.app.n8n.cloud/webhook/quota"
```
