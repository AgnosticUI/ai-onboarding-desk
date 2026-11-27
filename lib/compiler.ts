import { getCatalogGovernance } from '@/lib/catalog';
import { buildContractorSurfaceSpec } from '@/lib/surfaces/contractor';
import {
  buildFteSurfaceSpec,
  type A2uiComponentDef,
  type PersonaSurfaceSpec,
} from '@/lib/surfaces/fte';
import { buildOpsPolicySurfaceSpec } from '@/lib/surfaces/ops-policy';
import { buildVendorSurfaceSpec } from '@/lib/surfaces/vendor';
import type { OnboardingPersonaId } from '@/lib/validation';

export type { A2uiComponentDef, PersonaSurfaceSpec };

export const A2UI_PROTOCOL_VERSION = 'v1.0' as const;
export const AGNOSTIC_CATALOG_ID: string = getCatalogGovernance().catalogId;

export interface CreateSurfaceMessage {
  version: typeof A2UI_PROTOCOL_VERSION;
  createSurface: {
    surfaceId: string;
    catalogId: string;
    sendDataModel: true;
  };
}

export interface UpdateComponentsMessage {
  version: typeof A2UI_PROTOCOL_VERSION;
  updateComponents: {
    surfaceId: string;
    components: A2uiComponentDef[];
  };
}

export interface UpdateDataModelMessage {
  version: typeof A2UI_PROTOCOL_VERSION;
  updateDataModel: {
    surfaceId: string;
    path: '/';
    value: Record<string, unknown>;
  };
}

export type A2uiWireMessage =
  | CreateSurfaceMessage
  | UpdateComponentsMessage
  | UpdateDataModelMessage;

export type CompiledSurfaceStream = [
  CreateSurfaceMessage,
  UpdateComponentsMessage,
  UpdateDataModelMessage,
];

function getPersonaSurfaceSpec(
  personaId: OnboardingPersonaId,
  customPrompt?: string
): PersonaSurfaceSpec {
  switch (personaId) {
    case 'fte':
      return buildFteSurfaceSpec(customPrompt);
    case 'contractor':
      return buildContractorSurfaceSpec(customPrompt);
    case 'vendor':
      return buildVendorSurfaceSpec(customPrompt);
    case 'ops-policy':
      return buildOpsPolicySurfaceSpec(customPrompt);
  }
}

export function compilePersonaSurface(
  personaId: OnboardingPersonaId,
  customPrompt?: string
): CompiledSurfaceStream {
  const spec = getPersonaSurfaceSpec(personaId, customPrompt);

  return [
    {
      version: A2UI_PROTOCOL_VERSION,
      createSurface: {
        surfaceId: spec.surfaceId,
        catalogId: AGNOSTIC_CATALOG_ID,
        sendDataModel: true,
      },
    },
    {
      version: A2UI_PROTOCOL_VERSION,
      updateComponents: {
        surfaceId: spec.surfaceId,
        components: spec.components,
      },
    },
    {
      version: A2UI_PROTOCOL_VERSION,
      updateDataModel: {
        surfaceId: spec.surfaceId,
        path: '/',
        value: spec.initialDataModel,
      },
    },
  ];
}
