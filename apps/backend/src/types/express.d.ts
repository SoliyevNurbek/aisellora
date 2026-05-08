declare namespace Express {
  interface Request {
    auth?: {
      userId: string;
      email: string;
      role: "ADMIN" | "SELLER";
      sellerId?: string;
      mustChangePassword?: boolean;
    };
  }
}
