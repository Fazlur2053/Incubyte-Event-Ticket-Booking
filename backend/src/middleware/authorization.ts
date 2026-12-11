import type { RequestHandler, Response } from "express";
import { isObjectIdOrHexString, type Types } from "mongoose";
import { verifyToken } from "../auth/token";
import type { Role, UserModel } from "../auth/user.model";
import { ApiError } from "./http";

interface Principal {
  id: Types.ObjectId;
  role: Role;
}

function unauthorized() {
  return new ApiError(401, "UNAUTHORIZED", "Provide a valid bearer token.");
}

export function principal(response: Response): Principal {
  const user = response.locals.user as Principal | undefined;
  if (!user) throw unauthorized();
  return user;
}

export function authenticate(
  users: UserModel,
  jwtSecret: string,
): RequestHandler {
  return async (request, response, next) => {
    const token = /^Bearer (\S+)$/i.exec(
      request.get("authorization") ?? "",
    )?.[1];
    if (!token) throw unauthorized();
    let claims;
    try {
      claims = verifyToken(token, jwtSecret);
    } catch {
      throw unauthorized();
    }
    if (
      typeof claims === "string" ||
      typeof claims.exp !== "number" ||
      typeof claims.sub !== "string" ||
      !isObjectIdOrHexString(claims.sub)
    ) {
      throw unauthorized();
    }
    const user = await users.findById(claims.sub).select("role").lean();
    if (!user) throw unauthorized();
    response.locals.user = {
      id: user._id,
      role: user.role,
    } satisfies Principal;
    next();
  };
}

export const requireAdmin: RequestHandler = (_request, response, next) => {
  if (principal(response).role !== "admin") {
    throw new ApiError(403, "FORBIDDEN", "Administrator access is required.");
  }
  next();
};
