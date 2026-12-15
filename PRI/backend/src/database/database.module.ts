import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfiguration } from '../config/configuration';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseEntities, databaseMigrations} from './data-source';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const database = config.get<AppConfiguration['database']>('database');

        return {
          type: 'postgres' as const,
          host: database.host,
          port: database.port,
          username: database.username,
          password: database.password,
          database: database.database,
          entities: databaseEntities,
          migrations: databaseMigrations, 
          migrationsRun: true,
          migrationsTransactionMode: 'each',
          synchronize: false,
        };
      },
    }),
  ],
})
export class DatabaseModule {}
