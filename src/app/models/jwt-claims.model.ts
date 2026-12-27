export type JwtClaims = {
  sub?: string;
  username?: number;
  exp?: number;
  iat?: number;
  iss?: string;
  roles?: [];
}