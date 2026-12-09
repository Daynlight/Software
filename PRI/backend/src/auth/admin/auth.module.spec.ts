import { DynamicModule } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AdminAuthModule } from './auth.module';

type JwtOptions = {
  secret: string;
  signOptions: { expiresIn: string };
};
type JwtFactory = (cfg: ConfigService) => JwtOptions;

function getJwtFactory(): JwtFactory {
  const imports = Reflect.getMetadata('imports', AdminAuthModule) as unknown[];

  const jwtModule = imports.find(
    (item): item is DynamicModule =>
      typeof item === 'object' && item !== null && 'providers' in item,
  );

  const provider = jwtModule?.providers?.find(
    (p) => typeof p === 'object' && p !== null && 'useFactory' in p,
  ) as { useFactory: JwtFactory } | undefined;

  if (!provider) throw new Error('JwtModule factory provider not found');
  return provider.useFactory;
}

function fakeConfig(values: Record<string, string>): ConfigService {
  return {
    getOrThrow: (key: string) => {
      if (!(key in values)) throw new Error(`${key} missing`);
      return values[key];
    },
    get: (key: string) => values[key],
  } as unknown as ConfigService;
}

describe('AdminAuthModule JWT config', () => {
  const factory = getJwtFactory();

  it('uses JWT_SECRET and JWT_EXPIRES from config', () => {
    const options = factory(
      fakeConfig({ JWT_SECRET: 'secret', JWT_EXPIRES: '2h' }),
    );

    expect(options.secret).toBe('secret');
    expect(options.signOptions.expiresIn).toBe('2h');
  });

  it('falls back to 1d when JWT_EXPIRES is not set', () => {
    const options = factory(fakeConfig({ JWT_SECRET: 'secret' }));

    expect(options.signOptions.expiresIn).toBe('1d');
  });

  it('throws when JWT_SECRET is missing', () => {
    expect(() => factory(fakeConfig({}))).toThrow('JWT_SECRET missing');
  });
});
