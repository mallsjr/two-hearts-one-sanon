# Robenson & Merline

A no-build wedding website using plain HTML, CSS, and JavaScript.

## Preview locally

From the project root, run:

```sh
python3 -m http.server 8000 --directory public
```

Then open <http://localhost:8000>.

## Deploy with Cloudflare Workers

The site is served by the Cloudflare Worker `two-hearts-one-sanon` on the custom domain
`twoheartsonesanon.com`. `wrangler.jsonc` tells Cloudflare to serve the files in `public/`
and to run `src/worker.js` (the password check) before every request.

Deploy with:

```sh
npx wrangler deploy
```

There is no build step; the only code that runs on Cloudflare is `src/worker.js`.

## Password protection

The whole site (pages, photos, CSS and scripts) sits behind a password, checked by
`src/worker.js` before any file in `public/` is served.
Visitors enter the password each visit: access ends when the browser closes, or after 2 hours.
The password is not case-sensitive.

The password is never stored in this repository. Set it in Cloudflare:

1. Open **Workers & Pages → two-hearts-one-sanon → Settings → Variables and Secrets**.
2. Add a variable of type **Secret** named `SITE_PASSWORD`.
3. Deploy so the new value takes effect.

If `SITE_PASSWORD` is missing, the site shows "not available" instead of the content.
Changing the password signs everyone out.

`python3 -m http.server` doesn't run the password check. To test it locally, create a
`.dev.vars` file (already ignored by git) containing `SITE_PASSWORD=yourpassword`, then run:

```sh
npx wrangler dev
```
