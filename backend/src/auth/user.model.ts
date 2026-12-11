import {
  Schema,
  type Connection,
  type InferSchemaType,
  type Model,
} from "mongoose";

export const roles = ["user", "admin"] as const;
export type Role = (typeof roles)[number];

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
      maxlength: 254,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: roles, default: "user", required: true },
  },
  { timestamps: true },
);

type User = InferSchemaType<typeof userSchema>;
export type UserModel = Model<User>;

export function getUserModel(connection: Connection): UserModel {
  return (
    (connection.models.User as UserModel | undefined) ??
    connection.model("User", userSchema)
  );
}
