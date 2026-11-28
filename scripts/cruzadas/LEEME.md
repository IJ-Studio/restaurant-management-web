# Pruebas cruzadas web ↔ móvil ↔ API

Corren contra el API local y su base de pruebas (nunca producción: las dos suites abortan si la URL no es `localhost`).

```bash
# 1. API local con la base de pruebas (ver docs/validaciones/CRUZADAS.md del API)
# 2. Web (sin navegador): esquemas y formatos de la web contra el API
CRUZADAS_API_URL=http://localhost:10100 CRUZADAS_SALIDA=/tmp/cruzadas corepack pnpm test:cruzadas
# 3. Móvil (Jest, sin teléfono): repositorios, casos de uso y mappers reales
cd ../restaurant-management-mobile
CRUZADAS_API_URL=http://localhost:10100 CRUZADAS_ENTRADAS=../restaurant-management-web/scripts/cruzadas/entradas-reserva.json \
  CRUZADAS_SALIDA=/tmp/cruzadas npx jest cruzadas --coverage=false
# 4. Tabla X-04
node scripts/cruzadas/tabla.mjs /tmp/cruzadas
```

`entradas-reserva.json` es la lista única de entradas de X-04 que usan los dos clientes.
