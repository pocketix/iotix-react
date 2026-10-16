import {
  Group,
  GroupService as ApiGroupService,
  OpenAPI,
  Program,
  ProgramService as ApiProgramService,
  Version
} from "../generated";
import { Language } from "iotix-react/dist/types/model/meta-language.model";
import snapshot from "../data/backendSnapshot.json";

// Base URL of the demo backend, set when building (REACT_APP_API_BASE_URL). With
// it the demo loads device groups from that backend and offers Evaluate; without
// it the demo is a static site that reads the same data from a bundled snapshot
// and has no Evaluate. See example-backend in the iotix repository for the API.
const apiBaseUrl = process.env.REACT_APP_API_BASE_URL || "";

if (apiBaseUrl) {
  OpenAPI.BASE = apiBaseUrl;
}

const data = snapshot as unknown as {
  groups: Group[],
  groupsById: Record<string, Group>,
  programsOfGroup: Record<string, Program[]>,
  metaLanguages: Record<string, Language>
};

const SnapshotGroupService = {
  getAllGroups: async (includeDevices?: boolean): Promise<Group[]> => data.groups,
  getGroup: async (id: number, includeDevices?: boolean): Promise<Group | null> => data.groupsById[id] ?? null
};

const SnapshotProgramService = {
  getProgramOfGroup: async (id: number): Promise<Program[]> => data.programsOfGroup[id] ?? [],
  getMetaLanguage: async (version: Version): Promise<Language> => data.metaLanguages[version]
};

const GroupService = apiBaseUrl ? ApiGroupService : SnapshotGroupService;
const ProgramService = apiBaseUrl ? ApiProgramService : SnapshotProgramService;

export { apiBaseUrl, GroupService, ProgramService };
