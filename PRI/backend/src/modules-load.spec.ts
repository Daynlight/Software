import { AcademicYearModule } from './academic_year/academic_year.module';
import { AdminRequestsModule } from './admin_requests/admin_requests.module';
import { AdminsModule } from './admin/admin.module';
import { AdminAuthModule } from './auth/admin/auth.module';
import { MasterKeyAuthModule } from './auth/master_key/auth.module';
import { PromotorsModule } from './promotors/promotors.module';

describe('admin modules', () => {
  it('loads module classes', () => {
    expect(AcademicYearModule).toBeDefined();
    expect(AdminRequestsModule).toBeDefined();
    expect(AdminsModule).toBeDefined();
    expect(AdminAuthModule).toBeDefined();
    expect(MasterKeyAuthModule).toBeDefined();
    expect(PromotorsModule).toBeDefined();
  });
});
