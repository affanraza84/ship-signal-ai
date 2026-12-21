import {
  handleGetProjectRisks,
  handleGetReleaseDependencies,
  handleGetReleaseReadiness,
  handleGetReleaseRecommendations,
} from './lib/rovoActions';

/**
 * Forge Rovo Agent action handlers (all read-only, authenticated via api.asUser()).
 * Designed with reusable keys so they can later be exposed via rovo:mcp without duplication.
 */
export async function getReleaseReadiness(payload: unknown) {
  return handleGetReleaseReadiness(payload);
}

export async function getProjectRisks(payload: unknown) {
  return handleGetProjectRisks(payload);
}

export async function getReleaseDependencies(payload: unknown) {
  return handleGetReleaseDependencies(payload);
}

export async function getReleaseRecommendations(payload: unknown) {
  return handleGetReleaseRecommendations(payload);
}
