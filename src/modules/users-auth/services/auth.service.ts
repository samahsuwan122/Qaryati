
import { verifyPassword } from "./password.service";
import { createAccessToken } from "./token.service";
import type { UserRepository } from "../repositories/user.repository";
import { AppError } from "../../../shared/errors/AppError";

export class AuthenticationError extends AppError {
  constructor() {
    super(401, "INVALID_CREDENTIALS", "Invalid email or password.");
    this.name = "AuthenticationError";
  }
}

export class AuthService {
  constructor(
    private readonly userRepository: UserRepository,
  ) {}

  async login(email: string, password: string) {
    const normalizedEmail = email.trim().toLowerCase();

    const user = await this.userRepository.findByEmail(normalizedEmail);

    if (!user || !user.isActive) {
      throw new AuthenticationError();
    }

    const passwordMatches = await verifyPassword(
      password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      throw new AuthenticationError();
    }

    const accessToken = createAccessToken(
      String(user.id),
      user.role,
    );

    return {
      accessToken,
      tokenType: "Bearer",
      expiresIn: 900,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    };
  }
}
