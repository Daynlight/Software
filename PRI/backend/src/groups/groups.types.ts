import { GroupMemberRole } from '../database/tables/groups_members/groups_members.types';
import { JoinRequestStatus } from '../database/tables/join_requests/join_requests.types';
import { GroupWarning } from './groups.constants';

export interface GroupLeader {
  id: string;
  firstName: string;
  lastName: string;
}

export interface GroupSummary {
  id: string;
  name: string;
  description: string;
  isListed: boolean;
  isLocked: boolean;
  leader: GroupLeader;
  memberCount: number;
  maxMembers: number;
  recommendedMembers: number;
  freeSlots: number;
  isFull: boolean;
  isLarge: boolean;
  createdAt: Date;
  isMember: boolean;
  myRequestStatus: JoinRequestStatus | null;
}

export interface GroupMemberView {
  id: string;
  role: GroupMemberRole;
  joinedAt: Date;
  user: JoinRequestUser;
}

export interface JoinRequestUser {
  id: string;
  firstName: string;
  lastName: string;
  studentNumber: string | null;
  email: string | null;
}

export interface JoinRequestView {
  id: string;
  status: JoinRequestStatus;
  createdAt: Date;
  decidedAt: Date | null;
  user: JoinRequestUser;
}

export interface JoinRequestResult {
  request: JoinRequestView;
  warnings: GroupWarning[];
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

