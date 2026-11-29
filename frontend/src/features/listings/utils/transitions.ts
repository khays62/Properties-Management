import type { Listing, ListingAction } from "../types/listing";

export function getListingAvailableActions(
  listing: Pick<Listing, "status" | "unit_status">,
): ListingAction[] {
  if (listing.status === "DRAFT" || listing.status === "PAUSED") {
    return ["publish"];
  }
  if (listing.status === "PUBLISHED") return ["pause", "close"];
  if (
    (listing.status === "CLOSED" || listing.status === "EXPIRED") &&
    listing.unit_status === "AVAILABLE"
  ) {
    return ["relist"];
  }
  return [];
}
