import type {
  AllowlistedActionType,
  AutomationPlan,
  AutomationPlanStatus,
  AutomationStep,
} from '../types/lifeos';

const ALLOWED_ACTIONS: ReadonlySet<AllowlistedActionType> = new Set([
  'create_folder',
  'create_note',
  'organize_notes',
  'list_files',
  'add_task',
  'add_reminder',
  'delete_item',
]);

export function isAllowlistedAction(action: string): action is AllowlistedActionType {
  return ALLOWED_ACTIONS.has(action as AllowlistedActionType);
}

/**
 * Normalizes a relative sandbox path and blocks traversal outside workspace_sandbox.
 */
export function sanitizeRelativeSandboxPath(rawPath: string): {
  valid: boolean;
  normalized: string;
  reason?: string;
} {
  const trimmed = rawPath.trim().replace(/\\/g, '/');
  if (!trimmed) {
    return { valid: false, normalized: '', reason: 'Path cannot be empty.' };
  }
  if (trimmed.startsWith('/') || /^[a-zA-Z]:/.test(trimmed)) {
    return { valid: false, normalized: '', reason: 'Absolute paths are prohibited.' };
  }
  const segments = trimmed.split('/').filter(Boolean);
  if (segments.some((s) => s === '.' || s === '..')) {
    return { valid: false, normalized: '', reason: 'Path traversal segments (..) are prohibited.' };
  }
  const cleaned = segments
    .map((s) => s.replace(/[^a-zA-Z0-9._\- ]/g, '-').trim())
    .filter(Boolean)
    .join('/');

  if (!cleaned) {
    return { valid: false, normalized: '', reason: 'Sanitized path is empty.' };
  }

  return { valid: true, normalized: cleaned };
}

function slugifyFolderName(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'aria-project';
}

/**
 * Pure deterministic command parser that translates natural language
 * (English or Telugu keywords) into an allowlisted structured AutomationPlan.
 */
export function buildAutomationPlanFromCommand(rawCommand: string, nowIso = new Date().toISOString()): AutomationPlan {
  const command = rawCommand.trim();
  const lower = command.toLowerCase();
  const idBase = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const steps: AutomationStep[] = [];
  let intent = 'General Workspace Automation';

  // Detect folder creation + optional note organization
  const folderMatch = command.match(
    /(?:create|make|new)\s+(?:a\s+)?(?:folder|directory)\s+(?:for\s+|named\s+|called\s+)?["']?([a-zA-Z0-9 _-]{2,40})["']?/i
  );

  if (folderMatch || lower.includes('folder') || lower.includes('organize') || lower.includes('ఫోల్డర్')) {
    intent = 'Project Workspace Scaffolding & Note Organization';
    const topicName = folderMatch?.[1]?.replace(/\s+and\s+.*$/i, '').trim() || 'ai-project';
    const folderSlug = slugifyFolderName(topicName);

    steps.push({
      id: `step-${idBase}-1`,
      action: 'create_folder',
      label: `Create sandboxed directory "${folderSlug}"`,
      targetPath: folderSlug,
      requiresApproval: true,
      riskLevel: 'medium',
      status: 'awaiting_approval',
    });

    if (lower.includes('note') || lower.includes('organize') || lower.includes('నోట్స్')) {
      steps.push({
        id: `step-${idBase}-2`,
        action: 'create_note',
        label: `Create structured index note inside "${folderSlug}/README.md"`,
        targetPath: `${folderSlug}/README.md`,
        content: `# ${topicName}\n\nCreated by ARIA Automation Centre on ${nowIso}\n\n## Objectives\n- Organize research notes and architecture milestones\n- Track code experiments and validation benchmarks\n`,
        requiresApproval: true,
        riskLevel: 'medium',
        status: 'awaiting_approval',
      });

      steps.push({
        id: `step-${idBase}-3`,
        action: 'organize_notes',
        label: `Organize loose markdown notes into "${folderSlug}/notes"`,
        targetPath: `${folderSlug}/notes`,
        requiresApproval: true,
        riskLevel: 'medium',
        status: 'awaiting_approval',
      });
    }
  } else if (lower.includes('delete') || lower.includes('remove') || lower.includes('తొలగించు')) {
    intent = 'Sandboxed File Removal (High Risk)';
    const targetMatch = command.match(/(?:delete|remove)\s+(?:file|folder|item)?\s*["']?([a-zA-Z0-9._/-]+)["']?/i);
    const targetPath = targetMatch?.[1] || 'untitled-note.md';
    steps.push({
      id: `step-${idBase}-1`,
      action: 'delete_item',
      label: `Delete sandboxed item "${targetPath}"`,
      targetPath,
      requiresApproval: true,
      riskLevel: 'high',
      status: 'awaiting_approval',
    });
  } else if (lower.includes('remind') || lower.includes('reminder') || lower.includes('గుర్తు')) {
    intent = 'Schedule Reminder';
    const cleanTitle = command.replace(/^aria[,:\s]*/i, '').trim();
    steps.push({
      id: `step-${idBase}-1`,
      action: 'add_reminder',
      label: `Create reminder: "${cleanTitle}"`,
      metadata: {
        title: cleanTitle,
        time: '18:00',
        category: 'Study',
      },
      requiresApproval: false,
      riskLevel: 'low',
      status: 'planned',
    });
  } else if (lower.includes('list') || lower.includes('inspect') || lower.includes('show files')) {
    intent = 'Inspect Workspace Sandbox';
    steps.push({
      id: `step-${idBase}-1`,
      action: 'list_files',
      label: 'List verified files and folders inside workspace_sandbox',
      targetPath: '.',
      requiresApproval: false,
      riskLevel: 'low',
      status: 'planned',
    });
  } else {
    intent = 'Create Actionable Task & Workspace Note';
    const cleanTitle = command.replace(/^aria[,:\s]*/i, '').trim() || 'Follow up on ARIA task';
    steps.push({
      id: `step-${idBase}-1`,
      action: 'add_task',
      label: `Add task to Life Management: "${cleanTitle}"`,
      metadata: {
        title: cleanTitle,
        category: lower.includes('health') || lower.includes('yoga') ? 'Health' : lower.includes('gate') || lower.includes('study') ? 'Study' : 'Project',
        priority: lower.includes('urgent') || lower.includes('high') ? 'high' : 'medium',
      },
      requiresApproval: false,
      riskLevel: 'low',
      status: 'planned',
    });
  }

  const needsApproval = steps.some((s) => s.requiresApproval);
  const overallStatus: AutomationPlanStatus = needsApproval ? 'awaiting_approval' : 'planned';

  return {
    id: `plan-${idBase}`,
    command,
    intent,
    summary: `${steps.length} allowlisted step${steps.length > 1 ? 's' : ''} prepared (${needsApproval ? 'requires explicit permission' : 'safe to run'}).`,
    createdAt: nowIso,
    status: overallStatus,
    steps,
  };
}

export function computeNextPlanStatus(steps: AutomationStep[]): AutomationPlanStatus {
  if (steps.length === 0) return 'cancelled';
  if (steps.some((s) => s.status === 'running')) return 'running';
  if (steps.some((s) => s.status === 'failed')) return 'failed';
  if (steps.every((s) => s.status === 'cancelled')) return 'cancelled';
  if (steps.every((s) => s.status === 'completed_verified')) return 'completed_verified';
  if (steps.some((s) => s.status === 'awaiting_approval')) return 'awaiting_approval';
  return 'planned';
}
