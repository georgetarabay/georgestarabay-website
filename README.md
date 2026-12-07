# georgestarabay.com

Static website for Georges Tarabay. Plain HTML and CSS, no build step.

- `public/index.html`: the page content
- `public/style.css`: the styles
- `wrangler.jsonc`: Cloudflare settings (serves the `public` folder)
- `public/assets/`: images and video (to be copied from the old GoDaddy site before it is cancelled)

Hosting: Cloudflare (deploys automatically when `main` changes).
Contact form: Web3Forms (set the access key in `index.html`).
