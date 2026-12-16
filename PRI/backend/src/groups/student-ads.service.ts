import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UsosSessionUser } from '../auth/usos/auth.types';
import { GroupMember, MemberRole } from '../database/groups_members/groups_members.entity';
import { JoinRequest, JoinRequestStatus } from '../database/join_requests/join-requests.entity';
import { User, UserRole } from '../database/users/users.entity';
import { AdFilters, StudentAdDto } from './student-ads.dto';
import { GroupsService } from './groups.service';

export interface StudentAd extends StudentAdDto {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
}

@Injectable()
export class StudentAdsService {
  constructor(
    private readonly db: DataSource,
    private readonly groups: GroupsService,
  ) {}

  list(viewer: string, filters: AdFilters) {
    return this.db.query<
      (StudentAd & { invited: boolean; invitations: {groupId: string; name: string}[] })[]
    >(
      `
    SELECT a.id, a.user_id AS "userId", u.first_name AS "firstName", u.last_name AS "lastName",
           a.about, a.skills, a.interests,
           EXISTS (SELECT 1 FROM student_ad_invitations i JOIN groups g ON g.id=i.group_id
                   WHERE i.ad_id=a.id AND g.leader_id=$1) AS invited,
           ARRAY(SELECT json_build_object('groupId', g.id, 'name', g.name)
                 FROM student_ad_invitations i JOIN groups g ON g.id=i.group_id
                 WHERE i.ad_id=a.id AND a.user_id=$1 ORDER BY g.name) AS invitations
    FROM student_ads a JOIN users u ON u.id=a.user_id
    WHERE u.role='STUDENT'
      AND strpos(lower(concat_ws(' ',u.first_name,u.last_name,a.about,a.interests)),lower($2))>0
      AND strpos(lower(a.skills),lower($3))>0
    ORDER BY a.published_at DESC, a.id
   `,
      [viewer, filters.search, filters.skill],
    );
  }

  publish(userId: string, dto: StudentAdDto): Promise<StudentAd> {
    return this.db.transaction(async (manager) => {
      // Serialize publication with the membership trigger.
      const user = await manager.findOne(User, {
        where: { id: userId, role: UserRole.STUDENT },
        lock: { mode: 'pessimistic_write' },
      });
      if (!user)
        throw new ForbiddenException(
          'Tylko student może opublikować ogłoszenie',
        );
      if (await manager.existsBy(GroupMember, { user_id: userId }))
        throw new ConflictException('Należysz już do grupy');
      const [ad] = await manager.query<{ id: string }[]>(
        `
      INSERT INTO student_ads(user_id,about,skills,interests) VALUES ($1,$2,$3,$4)
      ON CONFLICT (user_id) DO UPDATE SET about=excluded.about,skills=excluded.skills,
        interests=excluded.interests,published_at=now()
      RETURNING id
    `,
        [userId, dto.about, dto.skills, dto.interests],
      );
      return {
        ...dto,
        id: ad.id,
        userId,
        firstName: user.first_name,
        lastName: user.last_name,
      };
    });
  }

  async withdraw(userId: string): Promise<void> {
    await this.db.query('DELETE FROM student_ads WHERE user_id=$1', [userId]);
  }

  async invite(
    user: UsosSessionUser,
    adId: string,
    groupId: string,
  ): Promise<void> {
    await this.db.transaction(async (manager) => {
      await this.groups.lockForInvitation(manager, user, groupId, 'invite');
      const ads = await manager.query(
        `
       SELECT a.id FROM student_ads a JOIN users u ON u.id=a.user_id
       WHERE a.id=$1 AND u.role='STUDENT' FOR UPDATE OF a
     `,
        [adId],
      );
      if (!ads.length)
        throw new NotFoundException('Ogłoszenie jest niedostępne');
      await manager.query(
        'INSERT INTO student_ad_invitations(ad_id,group_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
        [adId, groupId],
      );
    });
  }

  async reject(userId: string, adId: string, groupId: string): Promise<void> {
    const removed = await this.db.query(
      `WITH removed AS (
        DELETE FROM student_ad_invitations i USING student_ads a
        WHERE i.ad_id=a.id AND a.user_id=$1 AND a.id=$2 AND i.group_id=$3
        RETURNING i.ad_id
      ) SELECT * FROM removed`,
      [userId, adId, groupId],
    );
    if (!removed.length) throw new NotFoundException('Zaproszenie nie istnieje');
  }

  async accept(user: UsosSessionUser, adId: string, groupId: string): Promise<void> {
    await this.db.transaction(async (manager) => {
      const group = await this.groups.lockForInvitation(manager, user, groupId, 'accept');
      const invitations = await manager.query(
        `SELECT i.ad_id FROM student_ad_invitations i
         JOIN student_ads a ON a.id=i.ad_id JOIN users u ON u.id=a.user_id
         WHERE a.user_id=$1 AND a.id=$2 AND i.group_id=$3 AND u.role='STUDENT'
         FOR UPDATE OF a, i`,
        [user.id, adId, groupId],
      );
      if (!invitations.length) throw new NotFoundException('Zaproszenie nie istnieje');

      // The membership trigger withdraws the ad and all its invitations.
      const inserted = await manager.query(
        `INSERT INTO group_members(group_id,user_id,role) VALUES ($1,$2,$3)
         ON CONFLICT (user_id) DO NOTHING RETURNING id`,
        [groupId, user.id, MemberRole.MEMBER],
      );
      if (!inserted.length) throw new ConflictException('Należysz już do grupy');
      group.member_count += 1;
      await manager.save(group);
      await manager.update(
        JoinRequest,
        { user_id: user.id, status: JoinRequestStatus.PENDING },
        { status: JoinRequestStatus.CANCELLED, decided_by: user.id, decided_at: new Date() },
      );
    });
  }
}
