# Code-a-Cuisine

A smart web app that turns the ingredients you already have into three matching recipes.
It helps hobby cooks and shared flats reduce food waste while cooking varied and healthy meals.
Every generated recipe is saved to a public library that anyone can browse.

## Features

- Ingredient input with amounts and units (autocomplete)
- Portions (1-12), time category, cooking style, diet and number of cooking helpers (1-3)
- Exactly 3 AI-generated recipe suggestions using at least 70% of your ingredients
- Chronological step-by-step instructions with parallel steps and a to-do list per helper
- Nutrition analysis (calories and macros, per portion and total)
- IP-based daily quota (3 recipes per IP, 12 system-wide) with clear error messages
- Public recipe library with filtering by cooking style and pagination
- Responsive, touch-friendly design for desktop, tablet and smartphone
- Imprint page (Impressum)

## Tech stack

| Part | Technology |
|---|---|
| Frontend | Angular 21 (standalone components, signals), SCSS |
| Automation | n8n Cloud |
| AI | Google Gemini |
| Database | Supabase (PostgreSQL) |

## Architecture

```
Angular  --POST /generate-recipes-->  n8n  -->  Gemini
   |                                   |
   |                                   +--> Supabase (save recipes, track quota)
   |
   +--select (read-only)-------------> Supabase (recipe library)
```

The JSON exchanged between Angular and n8n is documented in
[docs/api-contract.md](docs/api-contract.md).

## Getting started

### Prerequisites

- Node.js 22 (>= 22.12) and npm
- Angular CLI 21

### Installation

```bash
git clone https://github.com/BilalAcil/Code-a-Cuisine.git
cd Code-a-Cuisine
npm install --legacy-peer-deps
```

### Configuration

Environment values (n8n webhook URL, Supabase URL and anon key) are set in
`src/environments/`. Never commit secrets: the Supabase service key and the Gemini API key
belong only in n8n credentials.

### Run

```bash
ng serve
```

Open http://localhost:4200.

### Build

```bash
ng build
```

### Deploy to a web server

`ng build` creates the finished website in `dist/code-a-cuisine/browser`. Upload everything in that folder
(including the hidden file `.htaccess`) to the web folder of your domain, for example with FTP.
The `.htaccess` file (from `public/.htaccess`) makes direct links such as `/cookbook/italian` work on Apache servers.
For another kind of server, send every address that is not a real file to `index.html`.
The app expects to be at the root of the domain; for a sub folder build with `ng build --base-href /folder/`.

## Pages

| Route | Page |
|---|---|
| `/` | Start page with the idea of the app |
| `/generate` | Enter the ingredients (name, amount, unit) |
| `/generate/preferences` | Portions, time, cooking style, diet and number of helpers |
| `/loading` | Waiting animation while the recipes are generated |
| `/results` | The three generated recipes |
| `/recipe/:id` | Full recipe: ingredients, steps per helper, nutrition, likes |
| `/cookbook` | Library: most liked recipes and the cooking styles |
| `/cookbook/:cuisine` | All recipes of one cooking style, paginated |
| `/imprint` | Imprint (Impressum) |

## Responsive design

The layout is built for three ranges: desktop (content up to 1440px wide, centered on wider screens),
tablet (769 to 1439px) and smartphone (up to 768px, checked down to 375px). Every page has two style files:
`page.scss` for desktop and tablet, and `page.mobile.scss` for the phone layout, which is loaded after it.
The breakpoints that are shared by several pages are in `src/app/styles/_breakpoints.scss`.
Text is at least 16px, small print (the back links) is 14px.

## Project structure

```
src/app/pages/        One folder per page (template, SCSS, phone SCSS, component)
src/app/components/   Shared components (info dialog, "generate a recipe" link)
src/app/directives/   Small helpers: drag to scroll, scroll hint, shrinking recipe title, blinking arrow, scrollbar
src/app/services/     Requests to n8n, Supabase access, form state, results state
src/app/guards/       Route guards (the preferences and results pages need the previous steps)
src/app/models/       TypeScript models for the API contract
src/app/data/         Options, ingredient suggestions and imprint data
docs/                 Documentation (API contract)
n8n/                  Exported n8n workflows (ready-made nodes only) and their setup guide
```

## Tests

```bash
ng test
```

## Documentation in the code

All functions are documented with JSDoc. The n8n workflows have no scripts: every node has a descriptive name and a note (see [`n8n/README.md`](n8n/README.md)).

## Imprint data

The data shown on the imprint page (name, address, email, phone) is in `src/app/data/legal-info.ts`.

## License

Educational project created as part of the Developer Akademie program.
