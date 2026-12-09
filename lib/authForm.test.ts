import { describe, expect, it } from "vitest";
import { firstInvalidField, validateAuthForm } from "./authForm";

describe("validateAuthForm", () => {
  it("accepts a complete login", () => {
    expect(validateAuthForm("login", { email: "jordan@example.com", password: "x" })).toEqual({});
  });

  it("asks for an email that looks like one", () => {
    expect(validateAuthForm("login", { email: "jordan@", password: "secret" }).email).toBe(
      "Enter an email like name@example.com",
    );
  });

  it("only asks for a password on login, without the sign-up rule", () => {
    expect(validateAuthForm("login", { email: "a@b.co", password: "" }).password).toBe(
      "Enter your password",
    );
    expect(validateAuthForm("login", { email: "a@b.co", password: "short" }).password).toBeUndefined();
  });

  it("needs a name and an 8 character password to join", () => {
    const errors = validateAuthForm("signup", { email: "a@b.co", password: "short", name: "  " });

    expect(errors.name).toBe("Add a name. It goes on your report and patches.");
    expect(errors.password).toBe("Use at least 8 characters");
  });

  it("accepts a complete sign-up", () => {
    expect(
      validateAuthForm("signup", { email: "a@b.co", password: "longenough", name: "Jordan" }),
    ).toEqual({});
  });
});

describe("firstInvalidField", () => {
  it("follows the order the fields appear in the form", () => {
    expect(firstInvalidField({ password: "x", email: "y", name: "z" })).toBe("name");
    expect(firstInvalidField({ password: "x" })).toBe("password");
    expect(firstInvalidField({})).toBeNull();
  });
});
