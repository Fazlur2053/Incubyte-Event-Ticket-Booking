import { readDatabaseConfig } from "../src/config/database";

const developmentUri = "mongodb+srv://dev.example.invalid/";
const testUri = "mongodb+srv://test.example.invalid/";
const environment = {
  MONGODB_URI: developmentUri,
  MONGODB_DB_NAME: "event_ticket_dev",
  TEST_MONGODB_URI: testUri,
  TEST_MONGODB_DB_NAME: "event_ticket_test",
};

describe("database configuration", () => {
  it("selects the development database for the server", () => {
    expect(readDatabaseConfig("development", environment)).toEqual({
      uri: developmentUri,
      dbName: "event_ticket_dev",
    });
  });

  it("selects the dedicated test connection and database", () => {
    expect(readDatabaseConfig("test", environment)).toEqual({
      uri: testUri,
      dbName: "event_ticket_test",
    });
  });

  it("never falls back to the development URI for tests", () => {
    expect(() =>
      readDatabaseConfig("test", { ...environment, TEST_MONGODB_URI: "" }),
    ).toThrow("TEST_MONGODB_URI");
  });

  it("refuses a test connection without an explicit development database name", () => {
    expect(() =>
      readDatabaseConfig("test", { ...environment, MONGODB_DB_NAME: "" }),
    ).toThrow("MONGODB_DB_NAME");
  });

  it("rejects matching development and test database names", () => {
    expect(() =>
      readDatabaseConfig("test", {
        ...environment,
        TEST_MONGODB_DB_NAME: "event_ticket_dev",
      }),
    ).toThrow("must differ");
  });

  it("rejects an unsupported URI without echoing its contents", () => {
    expect(() =>
      readDatabaseConfig("development", {
        ...environment,
        MONGODB_URI: "unexpected-value",
      }),
    ).toThrow(/^MONGODB_URI must start with mongodb:/);
  });
});
