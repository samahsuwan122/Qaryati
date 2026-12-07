
import { prisma } from "../../../shared/database/prisma";
import { hashPassword } from "./password.service";
import type { CreateUserInput } from "../validators/user-management.validator";
import { createAuditLog } from "./audit-log.service";
import { AppError } from "../../../shared/errors/AppError";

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

export class UserManagementError extends AppError {
  constructor(
    statusCode: number,
    message: string
  ) {
    super(statusCode, statusCode === 409 ? "CONFLICT" : "USER_MANAGEMENT_ERROR", message);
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
  async createUser(input: CreateUserInput, actorId: number) {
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
      return await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            name: input.name,
            email: input.email,
            password_hash: passwordHash,
            role_id: role.id,
            is_active: true,
          },
          select: publicUserSelect,
        });

        await createAuditLog(tx, {
          actorId,
          action: "CREATE",
          entityType: "User",
          entityId: user.id,
          newValues: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: input.role,
            is_active: user.is_active,
          },
        });

        return user;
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
