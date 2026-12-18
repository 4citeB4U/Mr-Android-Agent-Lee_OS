/*
LEEWAY HEADER — DO NOT REMOVE
REGION: LEEWAY.AGENT_LEE.SECURITY.INPUT_FIREWALL
TAG: LEEWAY.DIRECTIVE061.SECURITY_MATRIX.INPUT_FIREWALL_OBSERVER.V1
5WH:
WHAT = Maintain the existing InputFirewallAgent as the security-event observer.
WHY = Avoid false receipt claims and cross-tenant global freezing after a detection.
WHO = Outside source contributor; Creator and canonical authorities retain control.
WHERE = core/security/InputFirewallAgent.ts, original Mr-Android-Agent-Lee_OS.
WHEN = 2026-12-18 source correction.
HOW = Observe only redacted predispatch security signals from the original Perception Bus.
LICENSE = MIT (existing repository terms).
*/
import { PerceptionBus } from '../PerceptionBus.ts';
import type { PerceptionEvent, SecurityBlockPayload } from '../PerceptionBus.ts';

/**
 * Security observations are not authorization, independent Veritas, or
 * canonical Receipt Authority writes. The Perception Bus performs the
 * actual predispatch denial independently of observer initialization.
 */
export class InputFirewallAgent {
  private readonly bus = PerceptionBus.getInstance();
  private blockedCount = 0;
  private lastRuleId: string | null = null;

  constructor() {
    this.bus.subscribe('SECURITY_BLOCK', this.scan.bind(this));
  }

  scan(event: PerceptionEvent): void {
    if (event.type !== 'SECURITY_BLOCK' || event.source !== 'InputFirewall') return;
    const payload = event.payload as SecurityBlockPayload;
    if (payload.redacted !== true || typeof payload.ruleId !== 'string') return;
    this.blockedCount += 1;
    this.lastRuleId = payload.ruleId;
  }

  getDiagnostics(): Readonly<{ blockedCount: number; lastRuleId: string | null; canonicalReceiptsWritten: false }> {
    return Object.freeze({
      blockedCount: this.blockedCount,
      lastRuleId: this.lastRuleId,
      canonicalReceiptsWritten: false
    });
  }
}

// Preserves the original exported singleton, without global lockdown.
export const inputFirewall = new InputFirewallAgent();
