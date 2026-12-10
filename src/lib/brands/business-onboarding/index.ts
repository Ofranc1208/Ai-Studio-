/**
 * One-time business onboarding: website discovery, overview, Sol research assignment.
 * Upload/approve/load approved research stays in business-knowledge/.
 */
export {
  runCompanyDiscovery,
  getCompanyDiscoveryState,
  confirmCompanyOverview,
  discardCompanyOverview,
  readConfirmedOverview,
} from "./discover";
export { generateResearchAssignment } from "./research-assign";
export { readResearchAssignment, saveResearchAssignment } from "./store";
export type { ResearchAssignment } from "./store";
export type { CompanyOverviewDoc } from "./overview";