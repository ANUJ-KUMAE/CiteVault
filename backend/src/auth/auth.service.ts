import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { DatabaseService } from '../database/database.service';
import { AuthUser } from './current-user.decorator';
import { LoginDto, SignupDto } from './dto/auth.dto';

export interface AuthResponse {
  accessToken: string;
  user: AuthUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  async signup(dto: SignupDto): Promise<AuthResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.db.query<{ id: string }>(
      'SELECT id FROM users WHERE email = $1',
      [normalizedEmail],
    );
    if (existing.rows.length > 0) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.db.query<AuthUser>(
      `INSERT INTO users (email, name, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, email, name`,
      [normalizedEmail, dto.name.trim(), passwordHash],
    );

    const user = created.rows[0];
    return {
      accessToken: this.signToken(user),
      user,
    };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const result = await this.db.query<AuthUser & { password_hash: string }>(
      'SELECT id, email, name, password_hash FROM users WHERE email = $1',
      [normalizedEmail],
    );

    const userRow = result.rows[0];
    if (!userRow) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await bcrypt.compare(dto.password, userRow.password_hash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const user: AuthUser = {
      id: userRow.id,
      email: userRow.email,
      name: userRow.name,
    };

    return {
      accessToken: this.signToken(user),
      user,
    };
  }

  async updateProfile(userId: string, name: string): Promise<AuthUser> {
    const updated = await this.db.query<AuthUser>(
      `UPDATE users
       SET name = $1
       WHERE id = $2
       RETURNING id, email, name`,
      [name.trim(), userId],
    );
    return updated.rows[0];
  }

  private signToken(user: AuthUser): string {
    return this.jwtService.sign({ sub: user.id, email: user.email });
  }
}

