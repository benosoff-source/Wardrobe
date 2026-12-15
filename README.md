# Outfits

Ben's outfit builder. Phone and iPad, installable, works offline after the first visit.

Live site, once GitHub Pages is pointed at this workflow: [https://benosoff-source.github.io/Wardrobe/](https://benosoff-source.github.io/Wardrobe/)

## Add a piece

Edit `src/data/wardrobe.ts`. Copy an entry in the right list and change the id, name, and colour. Socks also need a `thickness` of `thin`, `regular`, or `thick`. Set `pop` only when that sock should be the outfit's single accent. Set `arriving: true` if it can be chosen before it lands.

## Develop

```bash
npm install
npm test
npm run dev
```

The dev server uses the `/Wardrobe/` base path, same as the published site.

## Health

The Health tab tracks calories for weight loss. Personal logs stay in the private `life-data` repository under `health/<person>/`. The files an assistant writes are described in `docs/health-data.md`.

## Pages

Pushes to `main` run `.github/workflows/pages.yml`, which builds and deploys with GitHub Actions.

If the site 404s, Pages is not switched on yet. In the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
