export type JwtClaims = {
  sub?: string;
  userId?: number;
  exp?: number;
  iat?: number;
  iss?: string;
  roles?: [];
}