import { DataSource } from 'typeorm';
import { InitialSchema1732400000000 } from './migrations/1732400000000-InitialSchema';
import { AddPromotorToUsersRoleEnum1733100000000 } from './migrations/1733100000000-AddPromotorToUsersRoleEnum';
import { AddGroupListing1733200000000 } from './migrations/1733200000000-AddGroupListing';
import { LockGroupsOnPromotorAcceptance1733300000000 } from './migrations/1733300000000-LockGroupsOnPromotorAcceptance';
import { AddPromotorProjectLimit1733400000000 } from './migrations/1733400000000-AddPromotorProjectLimit';
import { Refactor1733268600000 } from './migrations/1733268600000-Refactor';
import { AddUserProfile1733500000000 } from './migrations/1733500000000-AddUserProfile';
import { CreateAdmins1796603400000 } from './migrations/1796603400000-CreateAdmins';
import { CreateAdminRequests1796603400001 } from './migrations/1796603400001-CreateAdminRequests';
import { UpdateGroupsMemberCountCheckConstraint1765209600000 } from './migrations/1765209600000-UpdateGroupsMemberCountCheckConstraint';
import { UpdateGroupConstraints1765220600000 } from './migrations/1765220600000-UpdateGroupConstraints';
import { AddPreviousRoleToUsers1796603400002 } from './migrations/1796603400002-AddPreviousRoleToUsers';
import { StudentAds1796603400003 } from './migrations/1796603400003-StudentAds';
import { AddStudentType1733500000000 } from './migrations/1733500000000-AddStudentType';
import { AddUserMaxProjectsAndFields1733707626000 } from './migrations/1733707626000-AddUserMaxProjectsAndFields';
import { User } from './users/users.entity';
import { Group } from './groups/groups.entity';
import { GroupMember } from './groups_members/groups_members.entity';
import { JoinRequest } from './join_requests/join-requests.entity';
import { PromotorRequest } from './promotor-request/promotor-request.entity';
import { AcademicYear } from './academic_year/academic_year.entity';
import { Admin } from './admin/admin.entity';
import { AdminRequest } from './admin/requests.entity';

export const databaseEntities = [
  User,
  Group,
  GroupMember,
  JoinRequest,
  PromotorRequest,
  AcademicYear,
  Admin,
  AdminRequest,
];

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? process.env.USER,
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_DATABASE ?? 'pri_test',
  entities: databaseEntities,
  migrations: [
    InitialSchema1732400000000,
    AddPromotorToUsersRoleEnum1733100000000,
    AddGroupListing1733200000000,
    LockGroupsOnPromotorAcceptance1733300000000,
    AddPromotorProjectLimit1733400000000,
    Refactor1733268600000,
    AddUserProfile1733500000000,
    CreateAdmins1796603400000,
    CreateAdminRequests1796603400001,
    UpdateGroupsMemberCountCheckConstraint1765209600000,
    UpdateGroupConstraints1765220600000,
    AddPreviousRoleToUsers1796603400002,
    StudentAds1796603400003,
    AddStudentType1733500000000,
    AddUserMaxProjectsAndFields1733707626000,
  ],
  synchronize: false,
});
