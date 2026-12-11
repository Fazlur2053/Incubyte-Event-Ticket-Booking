import bcrypt from "bcrypt";
import { Router } from "express";
import type { Types } from "mongoose";
import {
  ApiError,
  conflict,
  isDuplicateKey,
  withBody,
} from "../middleware/http";
import { login, registration } from "./auth.input";
import { issueToken } from "./token";
import type { Role, UserModel } from "./user.model";

const bcryptCost = 12;
// A fixed bcrypt hash keeps the comparison cost when an email is unknown.
const dummyHash =
  "$2b$12$abcdefghijklmnopqrstuuSb1PFwcEkSVtptdKOiKGh0YGjrz7giO";
function session(
  user: { _id: Types.ObjectId; name: string; email: string; role: Role },
  secret: string,
) {
  const id = user._id.toString();
  const token = issueToken(id, secret);
  return {
    user: { id, name: user.name, email: user.email, role: user.role },
    token,
  };
}

export function authRoutes(users: UserModel, jwtSecret: string) {
  const router = Router();

  router.post(
    "/register",
    withBody(
      registration,
      async ({ name, email, password }, _request, response) => {
        const passwordHash = await bcrypt.hash(password, bcryptCost);
        await users.init();
        try {
          const user = await users.create({ name, email, passwordHash });
          response.status(201).json(session(user, jwtSecret));
        } catch (error) {
          if (isDuplicateKey(error))
            throw conflict("This email address is already registered.");
          throw error;
        }
      },
    ),
  );

  router.post(
    "/login",
    withBody(login, async ({ email, password }, _request, response) => {
      const user = await users.findOne({ email }).select("+passwordHash");
      const valid = await bcrypt.compare(
        password,
        user?.passwordHash ?? dummyHash,
      );
      if (!user || !valid)
        throw new ApiError(
          401,
          "INVALID_CREDENTIALS",
          "Email or password is incorrect.",
        );
      response.json(session(user, jwtSecret));
    }),
  );

  return router;
}
