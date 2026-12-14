import { AuditLog } from '../models/AuditLog.js';

/**
 * Persists an immutable audit trail entry for sensitive actions.
 */
export async function logAudit({ actor, action, entityType, entityId, metadata = {}, ipAddress = '' }) {
  if (!actor || !entityId) return null;
  return AuditLog.create({
    actor,
    action,
    entityType,
    entityId,
    metadata,
    ipAddress,
  });
}
