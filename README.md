# Fallen Angel

Una película corta controlada por el scroll: la caída de Ícaro del sol a Roma, entre pinturas que cobran vida. HTML, CSS, Canvas 2D y WebGL, sin dependencias ni build.

## Verlo en local

```
node serve.mjs
```

Abrí http://localhost:5173.

La figura usa dos dibujos: el ascenso, separado en capas (`assets/ascenso-*.png`), y la caída (`assets/icaro.webp`). `hero.js` los anima. Si cambiás el dibujo, ajustá allí el recorte y los huesos (`RIGS`).

## Publicar

En GitHub: Settings → Pages → Deploy from a branch → `main` / `(root)`.
