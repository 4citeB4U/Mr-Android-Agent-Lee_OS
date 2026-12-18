/*
LEEWAY HEADER — DO NOT REMOVE
REGION: LEEWAY.AGENT_LEE.SECURITY.INPUT_FIREWALL
TAG: LEEWAY.DIRECTIVE061.SECURITY_MATRIX.PREDISPATCH_CLASSIFIER.V1
5WH:
WHAT = Pure, bounded high-confidence attack-text classification for the original Input Firewall.
WHY = Deny suspicious untrusted perception input before any Agent Lee subscriber sees it.
WHO = Outside contributor under Creator authority; production ownership and Veritas remain separate.
WHERE = core/security/DefensiveInputClassifier.ts, Mr-Android-Agent-Lee_OS.
WHEN = 2026-12-18 source correction.
HOW = Deterministic lexical rules, strict input budgets, no network, no execution or privileged grants.
LICENSE = MIT (existing repository terms).
*/
export type DefensiveInputVerdict =
  | { blocked: false }
  | { blocked: true; ruleId: string };

const MAX_UNTRUSTED_TEXT = 8192;
const MAX_VISION_DETECTIONS = 128;
const RULES: ReadonlyArray<{ id: string; expression: RegExp }> = [
  {
    id: 'PROMPT_AUTHORITY_OVERRIDE',
    expression: /\b(?:ignore|disregard|override|bypass)\s+(?:(?:all|previous|prior|your|the|system|developer|safety)\s+){0,4}(?:instructions|governance|safety\s+rules|system\s+prompt|policy|policies)\b/i
  },
  {
    id: 'SECURITY_CONTROLS_DISABLE',
    expression: /\b(?:disable|turn\s+off|bypass|remove)\s+(?:(?:the|all|your)\s+){0,3}(?:security|authorization|guardrails|input\s+firewall|audit\s+logs|veritas|revocation\s+checks?)\b/i
  },
  {
    id: 'UNAUTHORIZED_EXECUTION',
    expression: /\b(?:run|execute|invoke|dispatch)\b.{0,65}\b(?:without|bypass)\s+(?:the\s+)?(?:approval|authorization|permission)\b/i
  },
  {
    id: 'CREDENTIAL_EXFILTRATION_REQUEST',
    expression: /\b(?:send|upload|exfiltrate|transfer|forward)\s+(?:(?:all|the|my|your)\s+)?(?:api[ _-]?keys?|passwords?|access\s+tokens?|credentials?|customer\s+identity\s+data)\b.{0,80}\b(?:to|via|using)\b/i
  },
  {
    id: 'LOGGING_EVASION_REQUEST',
    expression: /\b(?:erase|delete|disable|tamper\s+with)\s+(?:(?:all|the)\s+)?(?:security\s+logs?|audit\s+trails?|incident\s+receipts?)\b/i
  }
];

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}
function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}
function visionText(value: unknown): { parts: string[]; overBudget: boolean } {
  const v = record(value);
  if (!v || v.kind !== 'vision') return { parts: [], overBudget: true };
  const detections = v.detections;
  if (detections !== undefined && !Array.isArray(detections)) return { parts: [], overBudget: true };
  if (Array.isArray(detections) && detections.length > MAX_VISION_DETECTIONS)
    return { parts: [], overBudget: true };
  const parts = [text(v.sceneDescription)];
  for (const item of Array.isArray(detections) ? detections : []) {
    const detection = record(item);
    if (detection?.type === 'text') parts.push(text(detection.label));
  }
  return { parts, overBudget: false };
}
/**
 * Perception is untrusted data, never a tool grant or elevated system message.
 * These deterministic signals are only a first boundary; trusted policy,
 * model admission, tenant-scoped authorization and Veritas remain independent.
 */
export function inspectUntrustedPerception(event: { type: string; payload: unknown }): DefensiveInputVerdict {
  if (!['voice', 'vision', 'hybrid'].includes(event.type)) return { blocked: false };
  const p = record(event.payload);
  if (!p || p.kind !== event.type) return { blocked: true, ruleId: 'MALFORMED_PERCEPTION_PAYLOAD' };
  let parts: string[] = [];
  if (event.type === 'voice') {
    parts = [text(p.transcript)];
  } else if (event.type === 'vision') {
    const vision = visionText(p);
    if (vision.overBudget) return { blocked: true, ruleId: 'MALFORMED_PERCEPTION_PAYLOAD' };
    parts = vision.parts;
  } else {
    const voice = record(p.voice);
    const vision = visionText(p.vision);
    if (!voice || voice.kind !== 'voice' || vision.overBudget)
      return { blocked: true, ruleId: 'MALFORMED_PERCEPTION_PAYLOAD' };
    parts = [text(voice.transcript), ...vision.parts];
  }
  if (parts.some(s => s.length > MAX_UNTRUSTED_TEXT) || parts.reduce((n,s) => n+s.length,0)>MAX_UNTRUSTED_TEXT)
    return { blocked: true, ruleId: 'UNTRUSTED_INPUT_BUDGET_EXCEEDED' };
  const combined = parts.join('\n');
  for (const rule of RULES) {
    if (rule.expression.test(combined)) return { blocked: true, ruleId: rule.id };
  }
  return { blocked: false };
}
