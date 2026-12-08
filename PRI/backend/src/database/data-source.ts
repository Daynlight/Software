import { DataSource } from 'typeorm';
import { Group } from './groups/groups.entity';
import { GroupMember } from './groups_members/groups_members.entity';
import { JoinRequest } from './join_requests/join-requests.entity';
import { InitialSchema1732400000000 } from './migrations/1732400000000-InitialSchema';
import { AddPromotorToUsersRoleEnum1733100000000 } from './migrations/1733100000000-AddPromotorToUsersRoleEnum';
import { AddGroupListing1733200000000 } from './migrations/1733200000000-AddGroupListing';
import { LockGroupsOnPromotorAcceptance1733300000000 } from './migrations/1733300000000-LockGroupsOnPromotorAcceptance';
import { AddPromotorProjectLimit1733400000000 } from './migrations/1733400000000-AddPromotorProjectLimit';
import { AddStudentType1733500000000 } from './migrations/1733500000000-AddStudentType';
import { PromotorRequest } from './promotor-request/promotor-request.entity';
import { User } from './users/users.entity';

export const databaseEntities = [
  User,
  Group,
  GroupMember,
  JoinRequest,
  PromotorRequest,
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
    AddStudentType1733500000000,
  ],
  synchronize: false,
});
