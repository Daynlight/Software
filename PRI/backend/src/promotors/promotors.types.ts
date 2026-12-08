export interface PromotorSummary {
  id: string;
  usosId: number;
  firstName: string;
  lastName: string;
  email: string | null;
}

export interface PromotorCapacity {
  maxProjects: number;
  acceptedProjects: number;
}
