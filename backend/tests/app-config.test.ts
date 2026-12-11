import { readAppConfig } from "../src/config/app-config";

const testSecret = "unit-test-signing-key-only-not-a-real-secret";

it("defaults the port and reads the signing secret from the environment", () => {
  expect(readAppConfig({ JWT_SECRET: testSecret })).toEqual({
    port: 3001,
    jwtSecret: testSecret,
  });
});

it("accepts an explicit port", () => {
  expect(readAppConfig({ JWT_SECRET: testSecret, PORT: "8080" }).port).toBe(
    8080,
  );
});

it.each(["", "0", "65536", "3.5", "0x10"])(
  "rejects invalid port %p",
  (PORT) => {
    expect(() => readAppConfig({ JWT_SECRET: testSecret, PORT })).toThrow(
      "PORT",
    );
  },
);

it.each([undefined, "", "private-value"])(
  "rejects missing or short signing keys",
  (JWT_SECRET) => {
    expect(() => readAppConfig({ JWT_SECRET })).toThrow(
      /^JWT_SECRET must be at least 32 bytes\.$/,
    );
  },
);
