# App Android (Nicolás)

Todo lo de esta carpeta es tuyo. La guía completa: [`guias/GUIA-APP.md`](../guias/GUIA-APP.md). Cómo se ve, con logo, colores y fondos listos para copiar: [`guias/GUIA-DISENO-APP.md`](../guias/GUIA-DISENO-APP.md).

Para arrancar, desde la raíz del repo (la carpeta ya existe, por eso el punto):

```bash
cd mobile && npx create-expo-app@latest . --template blank-typescript
```

Copia el catálogo de bancos de `guias/bancos.json` a `mobile/src/bancos.json`. Mientras el API no tenga `/devices/*` e `/ingest/phone`, usa el servidor de mentira de §11.
