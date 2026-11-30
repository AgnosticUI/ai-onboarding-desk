import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "DIRECT_URL or DATABASE_URL is required to run prisma/seed.ts."
  );
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const SEED_RECORDS = [
  {
    id: "req_fte_1001",
    personaId: "fte",
    applicantName: "Ada Lovelace",
    applicantEmail: "ada.lovelace@acme.io",
    status: "approved",
    createdAt: new Date("2026-11-26T14:15:00.000Z"),
    updatedAt: new Date("2026-11-26T15:02:00.000Z"),
    payload: {
      fullName: "Ada Lovelace",
      workEmail: "ada.lovelace@acme.io",
      hardwareOs: "macos-arm64",
      benefitsTier: "standard-plus",
      provisionGithub: true,
      provisionSlack: true,
      securityAccepted: true,
    },
    auditTrail: [
      {
        id: "aud_1001_1",
        timestamp: new Date("2026-11-26T14:15:00.000Z"),
        actor: "ada.lovelace@acme.io",
        action: "submitted",
        note: "Submitted via A2UI FTE surface after ElementInternals FACE validation.",
      },
      {
        id: "aud_1001_2",
        timestamp: new Date("2026-11-26T15:02:00.000Z"),
        actor: "ops-lead@acme.io",
        action: "approved",
        note: "Hardware order #HW-8841 and Okta Day-1 group provisioned.",
      },
    ],
  },
  {
    id: "req_ctr_1002",
    personaId: "contractor",
    applicantName: "Grace Hopper (Compiler Systems LLC)",
    applicantEmail: "grace@compiler.dev",
    status: "pending",
    createdAt: new Date("2026-11-27T09:10:00.000Z"),
    updatedAt: new Date("2026-11-27T09:10:00.000Z"),
    payload: {
      contractorName: "Grace Hopper",
      contactEmail: "grace@compiler.dev",
      entityName: "Compiler Systems LLC",
      taxId: "12-3456789",
      weeklyHours: 30,
      accessScope: "staging-readonly",
      ndaAccepted: true,
    },
    auditTrail: [
      {
        id: "aud_1002_1",
        timestamp: new Date("2026-11-27T09:10:00.000Z"),
        actor: "grace@compiler.dev",
        action: "submitted",
        note: "Submitted W-9 EIN & 30h/wk cap; awaiting Hiring Manager sign-off.",
      },
    ],
  },
  {
    id: "req_vnd_1003",
    personaId: "vendor",
    applicantName: "Acme Telemetry Inc.",
    applicantEmail: "secops@acmetelemetry.com",
    status: "pending",
    createdAt: new Date("2026-11-27T10:30:00.000Z"),
    updatedAt: new Date("2026-11-27T10:30:00.000Z"),
    payload: {
      organizationName: "Acme Telemetry Inc.",
      technicalContactEmail: "secops@acmetelemetry.com",
      sandboxScope: "webhooks:read_write",
      webhookUrl: "https://acmetelemetry.com",
      soc2Attested: true,
    },
    auditTrail: [
      {
        id: "aud_1003_1",
        timestamp: new Date("2026-11-27T10:30:00.000Z"),
        actor: "secops@acmetelemetry.com",
        action: "submitted",
        note: "SOC2 Type II attested; pending API sandbox credential issuance.",
      },
    ],
  },
] as const;

async function main() {
  for (const record of SEED_RECORDS) {
    await prisma.onboardingRequest.upsert({
      where: { id: record.id },
      update: {
        personaId: record.personaId,
        applicantName: record.applicantName,
        applicantEmail: record.applicantEmail,
        status: record.status,
        payload: record.payload,
      },
      create: {
        id: record.id,
        personaId: record.personaId,
        applicantName: record.applicantName,
        applicantEmail: record.applicantEmail,
        status: record.status,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        payload: record.payload,
      },
    });

    for (const entry of record.auditTrail) {
      await prisma.auditLogEntry.upsert({
        where: { id: entry.id },
        update: {
          timestamp: entry.timestamp,
          actor: entry.actor,
          action: entry.action,
          note: entry.note,
        },
        create: {
          id: entry.id,
          requestId: record.id,
          timestamp: entry.timestamp,
          actor: entry.actor,
          action: entry.action,
          note: entry.note,
        },
      });
    }
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
    console.log("Seeded 3 baseline onboarding requests idempotently.");
  })
  .catch(async (error) => {
    console.error("Prisma seed failed:", error);
    await prisma.$disconnect();
    process.exit(1);
  });
