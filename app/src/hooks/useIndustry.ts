import { useSettings } from "./useApi";
import { getIndustryProfile } from "../utils/industries";

export function useIndustry() {
  const { data: settings } = useSettings();
  const selectedIndustry = settings?.general?.industry;
  return getIndustryProfile(
    typeof selectedIndustry === "string" ? selectedIndustry : undefined,
  );
}
