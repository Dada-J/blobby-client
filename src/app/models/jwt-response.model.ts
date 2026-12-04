export type JwtResponse = {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  tokenType: string;
}