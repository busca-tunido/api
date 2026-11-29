import {
  type Prisma,
  ProposalStatus,
  ProposalType,
  ReportReason,
  ReportStatus,
  Role,
} from '@prisma/sql-client';
import type { ProposalChangesDto } from '../../../src/proposals/dto/proposal-changes.dto.js';
import { DEMO_USERS, SEED_PROFILES, type SeedScale } from '../config.js';
import { AMENITY_DEFINITIONS } from '../seed-utils.js';
import type { DraftPension, DraftUser } from '../types.js';
import { createDeterministicObjectId } from './faker-blueprint.js';

type ModerationDataset = {
  users: readonly Pick<DraftUser, 'id' | 'email' | 'role'>[];
  pensions: readonly ModerationPension[];
};

type ModerationPension = Pick<
  DraftPension,
  'id' | 'landlordId' | 'amenities' | 'description' | 'address' | 'petsAllowed'
>;

type ModerationFixtures = {
  reports: Prisma.ReportCreateManyInput[];
  proposals: Prisma.PensionProposalCreateManyInput[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

const REPORT_DESCRIPTIONS: Record<ReportReason, string> = {
  FRAUD_OR_SCAM: 'Me pidieron un adelanto antes de confirmar la visita.',
  INACCURATE_PRICE: 'La mensualidad informada durante la visita difiere del precio publicado.',
  MISLEADING_PHOTOS: 'Las fotos muestran una habitación distinta de la que ofrecen.',
  HOUSE_RULES_VIOLATION: 'Las reglas de visita que nos indicaron no coinciden con la publicación.',
  PROPERTY_UNAVAILABLE: 'La publicación sigue activa aunque ya no quedan habitaciones.',
  INAPPROPRIATE_CONTENT: 'La descripción contiene un texto que perjudica a los postulantes.',
};

const RESOLVED_REPORT_NOTES: Record<ReportReason, string> = {
  FRAUD_OR_SCAM: 'Se revisó la solicitud de pago y se contactó al responsable de la publicación.',
  INACCURATE_PRICE: 'Se confirmó la mensualidad vigente y se corrigió el detalle del arriendo.',
  MISLEADING_PHOTOS: 'Se solicitaron imágenes actuales de la habitación ofrecida.',
  HOUSE_RULES_VIOLATION: 'Se verificaron las condiciones de visita y se aclararon en la ficha.',
  PROPERTY_UNAVAILABLE: 'Se actualizó la disponibilidad informada a los estudiantes.',
  INAPPROPRIATE_CONTENT: 'Se revisó y se corrigió el texto indicado en el reporte.',
};

const PROPOSAL_NOTES: Record<ProposalType, string> = {
  AMENITIES_UPDATE: 'Durante la visita confirmé que cambió el equipamiento compartido.',
  BASIC_INFO: 'Sugiero aclarar la descripción que se muestra en el anuncio.',
  LOCATION_UPDATE: 'La entrada para visitas se informó con una referencia diferente.',
  FULL_UPDATE: 'La descripción, dirección y reglas de la ficha necesitan una revisión.',
};

const REVIEW_NOTES: Record<Exclude<ProposalStatus, 'PENDING'>, string> = {
  APPROVED: 'La información fue verificada con el arrendador.',
  REJECTED: 'La información disponible no permitió confirmar los cambios propuestos.',
  MODIFIED_AND_APPROVED: 'Se ajustó la sugerencia según la información confirmada.',
};

const proposalTypes = Object.values(ProposalType);
const proposalStatuses = Object.values(ProposalStatus);
const reportReasons = Object.values(ReportReason);
const reportStatuses = Object.values(ReportStatus);

function proposalChanges(
  pension: ModerationPension,
  type: ProposalType,
  matchesCurrent: boolean,
): ProposalChangesDto {
  const description = matchesCurrent
    ? pension.description
    : `La administración actualizó el uso de espacios comunes. ${pension.description}`.slice(
        0,
        1500,
      );
  const address = matchesCurrent
    ? pension.address
    : `Acceso lateral, ${pension.address}`.slice(0, 120);

  switch (type) {
    case ProposalType.AMENITIES_UPDATE: {
      const existing = pension.amenities[0];
      const missing = AMENITY_DEFINITIONS.find(
        ({ slug }) => !pension.amenities.includes(slug),
      )?.slug;
      if (matchesCurrent) {
        return existing
          ? { amenitiesToAdd: [existing] }
          : { amenitiesToRemove: missing ? [missing] : [] };
      }
      return missing
        ? { amenitiesToAdd: [missing] }
        : { amenitiesToRemove: existing ? [existing] : [] };
    }
    case ProposalType.BASIC_INFO:
      return { description };
    case ProposalType.LOCATION_UPDATE:
      return { address };
    case ProposalType.FULL_UPDATE:
      return {
        description,
        address,
        petsAllowed: matchesCurrent ? pension.petsAllowed : !pension.petsAllowed,
      };
  }
}

export function generateModerationFixtures(
  dataset: ModerationDataset,
  scale: SeedScale,
): ModerationFixtures {
  const { pensions, users } = dataset;
  const students = users.filter(({ role }) => role === Role.STUDENT);
  if (!pensions.length || !students.length) return { reports: [], proposals: [] };

  const { reports: reportCount, proposals: proposalCount } = SEED_PROFILES[scale];
  const demoLandlord = users.find(({ email }) => email === DEMO_USERS.landlord.email);
  const demoPensions = pensions.filter(({ landlordId }) => landlordId === demoLandlord?.id);
  const otherPensions = pensions.filter(({ landlordId }) => landlordId !== demoLandlord?.id);
  const generalPensions = otherPensions.length ? otherPensions : pensions;
  const demoSlots = Math.min(demoPensions.length * 2, proposalCount);
  const today = Date.now();

  const reports = Array.from({ length: reportCount }, (_, index): Prisma.ReportCreateManyInput => {
    const pension = pensions[Math.floor((index * pensions.length) / reportCount)];
    const student = students[index % students.length];
    const reason = reportReasons[index % reportReasons.length];
    const status =
      reportStatuses[(index + Math.floor(index / reportReasons.length)) % reportStatuses.length];
    const createdAt = new Date(today - (10 + (index % 60)) * DAY_MS);
    const updatedAt =
      status === ReportStatus.PENDING ? createdAt : new Date(createdAt.getTime() + DAY_MS);
    const resolutionNotes =
      status === ReportStatus.RESOLVED
        ? RESOLVED_REPORT_NOTES[reason]
        : status === ReportStatus.DISMISSED
          ? 'No hubo antecedentes suficientes para confirmar el reporte después de la revisión.'
          : null;

    return {
      id: createDeterministicObjectId(`report-${pension.id}-${student.id}-${index}`),
      pensionId: pension.id,
      userId: student.id,
      reason,
      description: REPORT_DESCRIPTIONS[reason],
      status,
      resolutionNotes,
      createdAt,
      updatedAt,
    };
  });

  const proposals = Array.from(
    { length: proposalCount },
    (_, index): Prisma.PensionProposalCreateManyInput => {
      const isDemoSlot = index < demoSlots;
      const generalIndex = index - demoSlots;
      const pension = isDemoSlot
        ? demoPensions[index % demoPensions.length]
        : generalPensions[
            Math.floor((generalIndex * generalPensions.length) / (proposalCount - demoSlots))
          ];
      const student = students[(index + 1) % students.length];
      const type = proposalTypes[index % proposalTypes.length];
      const status =
        index < demoPensions.length
          ? ProposalStatus.PENDING
          : proposalStatuses[
              (index + Math.floor(index / proposalTypes.length)) % proposalStatuses.length
            ];
      const createdAt = new Date(today - (7 + (index % 90)) * DAY_MS);
      const proposedChanges = proposalChanges(pension, type, status === ProposalStatus.APPROVED);
      const base = {
        id: createDeterministicObjectId(`proposal-${pension.id}-${student.id}-${index}`),
        pensionId: pension.id,
        submittedById: student.id,
        type,
        status,
        proposedChanges: { ...proposedChanges },
        submissionNotes: PROPOSAL_NOTES[type],
        createdAt,
      };
      if (status === ProposalStatus.PENDING) return base;

      const appliedChanges =
        status === ProposalStatus.APPROVED
          ? { ...proposedChanges }
          : status === ProposalStatus.MODIFIED_AND_APPROVED
            ? { ...proposalChanges(pension, type, true) }
            : undefined;
      return {
        ...base,
        appliedChanges,
        reviewedById: pension.landlordId,
        reviewedAt: new Date(createdAt.getTime() + 2 * DAY_MS),
        reviewNotes: REVIEW_NOTES[status],
      };
    },
  );

  return { reports, proposals };
}
