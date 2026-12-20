import { z } from 'zod';

export const ProjectKeySchema = z
  .string()
  .trim()
  .min(1, 'Project key is required')
  .max(32, 'Project key is too long')
  .regex(/^[A-Za-z][A-Za-z0-9_]*$/, 'Invalid Jira project key format');

export const VersionIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^\d+$/, 'Invalid Jira version ID format');

export const IssueKeySchema = z
  .string()
  .trim()
  .min(3)
  .max(64)
  .regex(/^[A-Za-z][A-Za-z0-9_]*-\d+$/, 'Invalid Jira issue key format');

export const GetProjectVersionsInputSchema = z.object({
  projectKey: ProjectKeySchema,
});

export const GetReleaseIssuesInputSchema = z.object({
  projectKey: ProjectKeySchema,
  /**
   * Specific Jira version ID, 'unversioned' (issues with no fixVersion),
   * or null/omitted for all issues in the project.
   */
  versionId: z
    .union([VersionIdSchema, z.literal('unversioned'), z.null()])
    .optional(),
  maxIssues: z.number().int().min(1).max(250).optional(),
  nextPageToken: z.string().trim().min(1).max(2048).optional(),
});

export const GetIssueDetailsInputSchema = z.object({
  issueKey: IssueKeySchema,
});
