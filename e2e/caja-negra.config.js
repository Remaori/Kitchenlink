// Pruebas de caja negra por caso de uso (caja-negra/), con la misma ventana, base, API y app compilada
// que la validación. Al terminar arma docs/PRUEBAS_CAJA_NEGRA.pdf con las capturas (caja-negra/documento.js).
//   npm run e2e:caja-negra                              desde la raíz
//   E2E_OCULTO=1 E2E_LENTO=0 npm run e2e:caja-negra     sin ventana y a velocidad normal
// Solo se ejecutan los casos de uso que ya se revisaron según el cronograma (FECHA_REVISION o la fecha de hoy).
import { defineConfig } from '@playwright/test';
import validacion from './validacion.config.js';

export default defineConfig({
  ...validacion,
  testDir: './caja-negra',
  globalSetup: './caja-negra/documento.js',
  outputDir: 'resultados-caja-negra',
  // Una acción que no puede completarse falla en 10 s, no en el minuto de la prueba
  use: { ...validacion.use, actionTimeout: 10_000 },
});
