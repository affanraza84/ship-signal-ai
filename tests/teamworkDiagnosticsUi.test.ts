import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateDiagnosticsFlag,
  formatSafeErrorSummary,
  getTeamworkStatusLabel,
  isValidDiagnosticResponse,
} from '../static/frontend/src/lib/diagnosticsFormat';

describe('Teamwork Diagnostics UI Helpers & Flag Safety', () => {
  it('keeps diagnostics disabled by default', () => {
    assert.equal(evaluateDiagnosticsFlag({}), false);
    assert.equal(evaluateDiagnosticsFlag({ VITE_DEPLOY_ENV: 'development' }), false);
    assert.equal(
      evaluateDiagnosticsFlag({ VITE_ENABLE_TWG_DIAGNOSTICS: 'false', VITE_DEPLOY_ENV: 'development' }),
      false,
    );
  });

  it('enables diagnostics only when explicitly flagged outside production', () => {
    assert.equal(
      evaluateDiagnosticsFlag({
        VITE_ENABLE_TWG_DIAGNOSTICS: 'true',
        VITE_DEPLOY_ENV: 'development',
      }),
      true,
    );
    assert.equal(
      evaluateDiagnosticsFlag({
        VITE_ENABLE_TWG_DIAGNOSTICS: 'true',
        VITE_DEPLOY_ENV: 'production',
      }),
      false,
    );
  });

  it('maps every TeamworkStatus to a clear user-facing label', () => {
    assert.equal(getTeamworkStatusLabel('verified'), 'Successful response');
    assert.equal(getTeamworkStatusLabel('empty'), 'Empty response');
    assert.equal(getTeamworkStatusLabel('partial'), 'Partial response');
    assert.equal(getTeamworkStatusLabel('forbidden'), 'Forbidden response');
    assert.equal(getTeamworkStatusLabel('not_configured'), 'Unconfigured query');
    assert.equal(getTeamworkStatusLabel('error'), 'API failure');
  });

  it('validates diagnostic response shapes and rejects malformed payloads', () => {
    assert.equal(isValidDiagnosticResponse(null), false);
    assert.equal(isValidDiagnosticResponse('invalid'), false);
    assert.equal(isValidDiagnosticResponse({ assigned: {}, content: {} }), false);

    assert.equal(
      isValidDiagnosticResponse({
        assigned: { status: 'verified', items: [], pageInfo: null, partial: false, errors: [] },
        content: { status: 'forbidden', items: [], pageInfo: null, partial: false, errors: [{ code: 'FORBIDDEN', message: 'No access' }] },
        diagnostic: { timestamp: '2026-12-21T00:00:00.000Z', executionStatus: 'partial', errorSummary: 'content: FORBIDDEN' },
      }),
      true,
    );
  });

  it('formats safe error summaries without leaking extra fields', () => {
    assert.equal(
      formatSafeErrorSummary({
        status: 'verified',
        items: [],
        pageInfo: null,
        partial: false,
        errors: [],
      }),
      null,
    );

    assert.equal(
      formatSafeErrorSummary({
        status: 'forbidden',
        items: [],
        pageInfo: null,
        partial: false,
        errors: [{ code: 'FORBIDDEN', message: 'Missing scope' }],
      }),
      'FORBIDDEN: Missing scope',
    );
  });
});
