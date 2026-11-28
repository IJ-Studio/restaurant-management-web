# Registros (logs) · web

Regla: en la web solo `registrarError(error, contexto)` (`lib/registro/registrar-error.ts`): contexto + mensaje de hasta 200 caracteres + `digest`. Nunca cuerpos, tokens, correos, teléfonos ni el objeto de error. `tests/unidad/registros.spec.ts` falla si aparece un `console.*` fuera de ese archivo (excepción: el aviso de desarrollo de `Imagen`) o un `registrarError` con datos.

| Archivo | Antes | Ahora |
|---|---|---|
| `app/api/auth/login/route.ts` | `console.error("Backend error:", status, errorData)` en cada intento fallido | Solo un 5xx: `registrarError(new Error("El API respondió 5xx"))` |
| `app/api/auth/register/route.ts` | `console.error(..., error)` | Mensaje fijo |
| `app/api/auth/me/route.ts`, `logout/route.ts` | `console.error(..., error)` / nombre | Mensaje fijo |
| `lib/seguridad/secreto-jwt.ts` | `console.error` | `registrarError` (sin el valor) |
| `components/IdleLogout.tsx` | `console.error(err)` | Borrado (no se usaba) |
| `components/ui/Imagen.tsx` | `console.warn(…, src)` en desarrollo | Sin la URL |
