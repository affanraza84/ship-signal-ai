import { evaluateDiagnosticsFlag } from './diagnosticsFormat';

/**
 * Enable only for temporary development deploys:
 *   VITE_ENABLE_TWG_DIAGNOSTICS=true VITE_DEPLOY_ENV=development npm run build
 */
export function isTwgDiagnosticsEnabled(): boolean {
  return evaluateDiagnosticsFlag({
    VITE_ENABLE_TWG_DIAGNOSTICS: import.meta.env.VITE_ENABLE_TWG_DIAGNOSTICS,
    VITE_DEPLOY_ENV: import.meta.env.VITE_DEPLOY_ENV,
  });
}
