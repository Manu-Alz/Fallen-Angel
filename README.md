# Fallen Angel

Una película corta controlada por el scroll: la caída de Ícaro en cinco actos. HTML, CSS, Canvas 2D y WebGL, sin dependencias ni build.

## Verlo en local

```
node serve.mjs
```

Abrí http://localhost:5173.

La figura usa dos dibujos, `assets/icaro-ascenso-cut.png` y `assets/icaro.webp` (caída); `hero.js` le quita el fondo blanco y anima las alas. Si cambiás el dibujo, ajustá allí el recorte y los huesos (`RIGS`).

## Publicar

En GitHub: Settings → Pages → Deploy from a branch → `main` / `(root)`.
