
import { prisma } from "../../../shared/database/prisma";
import { hashPassword } from "./password.service";
import type { CreateUserInput } from "../validators/user-management.validator";

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  is_active: true,
  created_at: true,
  updated_at: true,
  role: {
    select: {
      name: true,
    },
  },
} as const;

export class UserManagementError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "UserManagementError";
  }
}

export class UserManagementService {
  // GET /api/v1/users
  async getAllUsers() {
    return prisma.user.findMany({
      select: publicUserSelect,
      orderBy: {
        id: "asc",
      },
    });
  }

  // GET /api/v1/users/:id
  async getUserById(id: number) {
    return prisma.user.findUnique({
      where: { id },
      select: publicUserSelect,
    });
  }

  // POST /api/v1/users
  async createUser(input: CreateUserInput) {
    const role = await prisma.role.findUnique({
      where: {
        name: input.role,
      },
    });

    if (!role) {
      throw new UserManagementError(
        400,
        "The selected role does not exist."
      );
    }

    const passwordHash = await hashPassword(input.password);

    try {
      return await prisma.user.create({
        data: {
          name: input.name,
          email: input.email,
          password_hash: passwordHash,
          role_id: role.id,
          is_active: true,
        },
        select: publicUserSelect,
      });
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        throw new UserManagementError(
          409,
          "A user with this email already exists."
        );
      }

      throw error;
    }
  }
}
