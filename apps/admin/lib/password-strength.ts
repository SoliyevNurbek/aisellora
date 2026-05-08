export type PasswordCheck = {
  label: string;
  passed: boolean;
};

export function getPasswordChecks(password: string): PasswordCheck[] {
  return [
    { label: "Kamida 8 ta belgi", passed: password.length >= 8 },
    { label: "Katta harf bor", passed: /[A-Z]/.test(password) },
    { label: "Kichik harf bor", passed: /[a-z]/.test(password) },
    { label: "Raqam bor", passed: /\d/.test(password) },
  ];
}

export function isSecurePassword(password: string) {
  return getPasswordChecks(password).every((check) => check.passed);
}
