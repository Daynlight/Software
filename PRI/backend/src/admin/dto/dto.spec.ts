import { plainToInstance } from 'class-transformer';
import { LoginDto } from './login.dto';
import { SearchAdminUsersQueryDto } from './search-users.dto';

describe('admin DTOs', () => {
  it('instantiates login data', () => {
    const dto = new LoginDto();
    dto.email = 'admin@example.com';
    dto.password = 'Password123!';

    expect(dto.email).toBe('admin@example.com');
  });

  it('provides search defaults and transforms query values', () => {
    const defaults = new SearchAdminUsersQueryDto();
    const parsed = plainToInstance(SearchAdminUsersQueryDto, {
      page: '2',
      limit: '10',
      search: 'Jan',
    });

    expect(defaults.page).toBe(1);
    expect(defaults.limit).toBe(20);
    expect(parsed.page).toBe(2);
    expect(parsed.limit).toBe(10);
    expect(parsed.search).toBe('Jan');
  });
});
