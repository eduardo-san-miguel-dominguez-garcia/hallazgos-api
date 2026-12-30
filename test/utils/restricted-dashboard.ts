import { RESTRICTED_DASHBOARD_EMAILS } from '../../src/users/special-accounts.js';

export const RESTRICTED_TEST_EMAIL = 'restringido@hallazgos.test';

/**
 * Agrega una cuenta ficticia a la lista de dashboard restringido durante el
 * `describe` (o el archivo) que la llama: la lista real puede estar vacía.
 */
export const useRestrictedDashboardAccount = () => {
  const emails = RESTRICTED_DASHBOARD_EMAILS as string[];

  beforeAll(() => {
    emails.push(RESTRICTED_TEST_EMAIL);
  });
  afterAll(() => {
    emails.splice(emails.indexOf(RESTRICTED_TEST_EMAIL), 1);
  });
};
