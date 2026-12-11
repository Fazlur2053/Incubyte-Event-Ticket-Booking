import jwt from "jsonwebtoken";

const algorithm = "HS256";
const issuer = "event-ticket-booking";

export function issueToken(subject: string, secret: string) {
  return jwt.sign({}, secret, { algorithm, issuer, subject, expiresIn: "1h" });
}

export function verifyToken(token: string, secret: string) {
  return jwt.verify(token, secret, { algorithms: [algorithm], issuer });
}
