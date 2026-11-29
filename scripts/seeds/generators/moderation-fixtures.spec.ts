import { ProposalStatus, ProposalType, ReportReason, ReportStatus, Role } from '@prisma/sql-client';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { ProposalChangesDto } from '../../../src/proposals/dto/proposal-changes.dto.js';
import { DEMO_USERS, SEED_PROFILES } from '../config.js';
import { generateModerationFixtures } from './moderation-fixtures.js';

const demoLandlordId = 'landlord-demo-fixture';
const otherLandlordId = 'landlord-other-fixture';
const students = Array.from({ length: 10 }, (_, index) => ({
  id: `student-${index}`,
  email: `student-${index}@example.test`,
  role: Role.STUDENT,
}));
const pensions = Array.from({ length: 40 }, (_, index) => ({
  id: (index + 1).toString(16).padStart(24, '0'),
  landlordId: index < 3 ? demoLandlordId : otherLandlordId,
  amenities: index % 2 ? ['agua-caliente'] : [],
  description: `Alojamiento de prueba ${index}`,
  address: `Calle de prueba ${index}`,
  petsAllowed: index % 2 === 0,
}));
const dataset = {
  users: [
    { id: demoLandlordId, email: DEMO_USERS.landlord.email, role: Role.LANDLORD },
    { id: otherLandlordId, email: 'landlord@example.test', role: Role.LANDLORD },
    ...students,
  ],
  pensions,
};

describe.each(['base', 'variant'] as const)('%s moderation fixtures', (scale) => {
  it('scales reports and covers every Prisma reason and status with valid references', () => {
    const { reports } = generateModerationFixtures(dataset, scale);
    expect(reports).toHaveLength(SEED_PROFILES[scale].reports);
    expect(new Set(reports.map(({ reason }) => reason))).toEqual(
      new Set(Object.values(ReportReason)),
    );
    expect(new Set(reports.map(({ status }) => status))).toEqual(
      new Set(Object.values(ReportStatus)),
    );
    expect(new Set(reports.map(({ id }) => id)).size).toBe(reports.length);
    expect(new Set(reports.map(({ description }) => description)).size).toBeGreaterThan(1);
    const studentIds = students.map(({ id }) => id);

    for (const report of reports) {
      expect(report.id).toMatch(/^[0-9a-f]{24}$/);
      expect(pensions.some(({ id }) => id === report.pensionId)).toBe(true);
      expect(studentIds).toContain(report.userId);
      const closed =
        report.status === ReportStatus.RESOLVED || report.status === ReportStatus.DISMISSED;
      if (closed) expect(report.resolutionNotes?.trim()).toBeTruthy();
      else expect(report.resolutionNotes).toBeNull();
    }
  });

  it('provides diverse proposals, including pending demo cases and consistent review metadata', () => {
    const { proposals } = generateModerationFixtures(dataset, scale);
    expect(proposals).toHaveLength(SEED_PROFILES[scale].proposals);
    expect(new Set(proposals.map(({ type }) => type))).toEqual(
      new Set(Object.values(ProposalType)),
    );
    expect(new Set(proposals.map(({ status }) => status))).toEqual(
      new Set(Object.values(ProposalStatus)),
    );
    expect(new Set(proposals.map(({ id }) => id)).size).toBe(proposals.length);
    const studentIds = students.map(({ id }) => id);
    const byId = new Map(pensions.map((pension) => [pension.id, pension]));

    for (const pension of pensions.filter(({ landlordId }) => landlordId === demoLandlordId)) {
      const related = proposals.filter(({ pensionId }) => pensionId === pension.id);
      expect(related.length).toBeGreaterThanOrEqual(2);
      expect(related.some(({ status }) => status === ProposalStatus.PENDING)).toBe(true);
    }

    for (const proposal of proposals) {
      const pension = byId.get(proposal.pensionId);
      expect(pension).toBeDefined();
      expect(proposal.id).toMatch(/^[0-9a-f]{24}$/);
      expect(studentIds).toContain(proposal.submittedById);
      expect(
        validateSync(plainToInstance(ProposalChangesDto, proposal.proposedChanges), {
          whitelist: true,
          forbidNonWhitelisted: true,
        }),
      ).toEqual([]);

      if (proposal.status === ProposalStatus.PENDING) {
        expect(proposal.reviewedById).toBeUndefined();
        expect(proposal.reviewedAt).toBeUndefined();
        expect(proposal.reviewNotes).toBeUndefined();
      } else {
        expect(proposal.reviewedById).toBe(pension?.landlordId);
        expect(proposal.reviewNotes?.trim()).toBeTruthy();
        expect(Number(proposal.reviewedAt)).toBeGreaterThan(Number(proposal.createdAt));
      }

      if (proposal.status === ProposalStatus.APPROVED) {
        expect(proposal.appliedChanges).toEqual(proposal.proposedChanges);
      } else if (proposal.status === ProposalStatus.MODIFIED_AND_APPROVED) {
        expect(proposal.appliedChanges).toBeDefined();
        expect(proposal.appliedChanges).not.toEqual(proposal.proposedChanges);
        expect(validateSync(plainToInstance(ProposalChangesDto, proposal.appliedChanges))).toEqual(
          [],
        );
      } else {
        expect(proposal.appliedChanges).toBeUndefined();
      }
    }
  });
});
