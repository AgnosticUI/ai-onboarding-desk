import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  isOnboardingPersonaId,
  type OnboardingPersonaId,
} from "@/lib/validation";

export type OnboardingRequestStatus = "pending" | "approved" | "rejected";

export interface AuditTrailEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: "submitted" | "approved" | "rejected";
  note: string;
}

export interface OnboardingRequestRecord {
  id: string;
  personaId: OnboardingPersonaId;
  applicantName: string;
  applicantEmail: string;
  status: OnboardingRequestStatus;
  createdAt: string;
  updatedAt: string;
  payload: Record<string, unknown>;
  auditTrail: AuditTrailEntry[];
}

export interface CreateOnboardingRequestInput {
  personaId: OnboardingPersonaId;
  applicantName: string;
  applicantEmail: string;
  payload: Record<string, unknown>;
}

export interface ReviewOnboardingRequestInput {
  id: string;
  decision: "approved" | "rejected";
  reviewerEmail: string;
  note?: string;
}

function normalizeStatus(status: string): OnboardingRequestStatus {
  if (status === "approved" || status === "rejected") {
    return status;
  }
  return "pending";
}

function normalizeAuditAction(
  action: string
): "submitted" | "approved" | "rejected" {
  if (action === "approved" || action === "rejected") {
    return action;
  }
  return "submitted";
}

function mapPrismaRecord(row: {
  id: string;
  personaId: string;
  applicantName: string;
  applicantEmail: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  payload: Prisma.JsonValue;
  auditTrail: Array<{
    id: string;
    timestamp: Date;
    actor: string;
    action: string;
    note: string;
  }>;
}): OnboardingRequestRecord {
  const personaId: OnboardingPersonaId = isOnboardingPersonaId(row.personaId)
    ? row.personaId
    : "fte";
  const payload =
    row.payload && typeof row.payload === "object" && !Array.isArray(row.payload)
      ? (row.payload as Record<string, unknown>)
      : {};

  return {
    id: row.id,
    personaId,
    applicantName: row.applicantName,
    applicantEmail: row.applicantEmail,
    status: normalizeStatus(row.status),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    payload,
    auditTrail: row.auditTrail.map((entry) => ({
      id: entry.id,
      timestamp: entry.timestamp.toISOString(),
      actor: entry.actor,
      action: normalizeAuditAction(entry.action),
      note: entry.note,
    })),
  };
}

export async function listOnboardingRequests(): Promise<
  OnboardingRequestRecord[]
> {
  const rows = await prisma.onboardingRequest.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      auditTrail: {
        orderBy: { timestamp: "asc" },
      },
    },
  });

  return rows.map(mapPrismaRecord);
}

export async function getOnboardingRequestById(
  id: string
): Promise<OnboardingRequestRecord | null> {
  const row = await prisma.onboardingRequest.findUnique({
    where: { id },
    include: {
      auditTrail: {
        orderBy: { timestamp: "asc" },
      },
    },
  });

  return row ? mapPrismaRecord(row) : null;
}

export async function createOnboardingRequest(
  input: CreateOnboardingRequestInput
): Promise<OnboardingRequestRecord> {
  const now = new Date();
  const shortPrefix =
    input.personaId === "ops-policy" ? "ops" : input.personaId;
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  const id = `req_${shortPrefix}_${Date.now()}_${suffix}`;

  const created = await prisma.onboardingRequest.create({
    data: {
      id,
      personaId: input.personaId,
      applicantName: input.applicantName,
      applicantEmail: input.applicantEmail,
      status: "pending",
      createdAt: now,
      updatedAt: now,
      payload: input.payload as Prisma.InputJsonValue,
      auditTrail: {
        create: {
          timestamp: now,
          actor: input.applicantEmail,
          action: "submitted",
          note: `Submitted via governed A2UI ${input.personaId} surface with ElementInternals FACE validation.`,
        },
      },
    },
    include: {
      auditTrail: {
        orderBy: { timestamp: "asc" },
      },
    },
  });

  return mapPrismaRecord(created);
}

export async function reviewOnboardingRequest(
  input: ReviewOnboardingRequestInput
): Promise<OnboardingRequestRecord | null> {
  const existing = await prisma.onboardingRequest.findUnique({
    where: { id: input.id },
  });
  if (!existing) {
    return null;
  }

  const now = new Date();
  const normalizedReviewer = input.reviewerEmail.trim().toLowerCase();
  const trimmedNote =
    input.note && input.note.trim().length > 0
      ? input.note.trim()
      : input.decision === "approved"
        ? "Approved via Compliance Review Desk."
        : "Rejected via Compliance Review Desk.";

  const updated = await prisma.onboardingRequest.update({
    where: { id: input.id },
    data: {
      status: input.decision,
      updatedAt: now,
      auditTrail: {
        create: {
          timestamp: now,
          actor: normalizedReviewer,
          action: input.decision,
          note: trimmedNote,
        },
      },
    },
    include: {
      auditTrail: {
        orderBy: { timestamp: "asc" },
      },
    },
  });

  return mapPrismaRecord(updated);
}
