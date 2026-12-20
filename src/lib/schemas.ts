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

export const RiskWeightsSchema = z.object({
  criticalBugs: z.number().finite().min(0).max(100),
  blockedDependencies: z.number().finite().min(0).max(100),
  highPriorityOpen: z.number().finite().min(0).max(100),
  incompleteRequirements: z.number().finite().min(0).max(100),
  ownershipAndStaleness: z.number().finite().min(0).max(100),
});

export const GetProjectVersionsInputSchema = z.object({
  projectKey: ProjectKeySchema,
});

export const GetReleaseIssuesInputSchema = z.object({
  projectKey: ProjectKeySchema,
  versionId: z
    .union([VersionIdSchema, z.literal('unversioned'), z.null()])
    .optional(),
  maxIssues: z.number().int().min(1).max(250).optional(),
  nextPageToken: z.string().trim().min(1).max(2048).optional(),
});

export const GetIssueDetailsInputSchema = z.object({
  issueKey: IssueKeySchema,
});

export const AnalyzeReleaseInputSchema = z.object({
  projectKey: ProjectKeySchema,
  versionId: z
    .union([VersionIdSchema, z.literal('unversioned'), z.null()])
    .optional(),
  maxIssues: z.number().int().min(1).max(250).optional(),
  weights: RiskWeightsSchema.optional(),
});

export const AskCopilotInputSchema = z.object({
  projectKey: ProjectKeySchema,
  versionId: z
    .union([VersionIdSchema, z.literal('unversioned'), z.null()])
    .optional(),
  question: z.string().trim().min(2, 'Question is too short').max(600, 'Question is too long'),
});

export const GetCreateIssueMetadataInputSchema = z.object({
  projectKey: ProjectKeySchema,
});

export const CreateActionIssueInputSchema = z.object({
  projectKey: ProjectKeySchema,
  versionId: z
    .union([VersionIdSchema, z.literal('unversioned'), z.null()])
    .optional(),
  recommendationId: z.string().trim().min(1).max(128),
  summary: z.string().trim().min(3, 'Summary must be at least 3 characters').max(255),
  description: z.string().trim().max(4000).optional(),
  issueTypeName: z.string().trim().min(1).max(64),
  priorityName: z.enum(['Highest', 'High', 'Medium', 'Low']).optional(),
  labels: z.array(z.string().trim().min(1).max(64).regex(/^\S+$/, 'Labels cannot contain spaces')).max(10).optional(),
  evidenceKeys: z.array(IssueKeySchema).max(20).optional(),
  confirmed: z.literal(true, {
    errorMap: () => ({ message: 'Explicit user confirmation is required before creating a Jira issue.' }),
  }),
});

export const ListCreatedActionsInputSchema = z.object({
  projectKey: ProjectKeySchema,
});

export const RiskSeveritySchema = z.enum(['critical', 'high', 'medium', 'low']);

export const AiReleaseAnalysisSchema = z.object({
  provider: z.enum(['deterministic-fallback', 'external-llm']),
  aiAvailable: z.boolean(),
  availabilityNote: z.string().min(1),
  executiveSummary: z.string().min(1),
  blockers: z.array(
    z.object({
      issueKey: IssueKeySchema,
      summary: z.string().min(1),
      reason: z.string().min(1),
    }),
  ),
  evidence: z.array(
    z.object({
      issueKey: IssueKeySchema,
      claim: z.string().min(1),
    }),
  ),
  recommendations: z.array(
    z.object({
      title: z.string().min(1),
      severity: RiskSeveritySchema,
      rationale: z.string().min(1),
      evidenceKeys: z.array(IssueKeySchema),
    }),
  ),
  uncertainty: z.array(z.string().min(1)),
  unansweredQuestions: z.array(z.string().min(1)),
  generatedAt: z.string().min(1),
});
