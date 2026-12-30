import {
  buildAdmin,
  buildSupervisor,
  buildUser,
} from '../../test/utils/index.js';
import {
  RESTRICTED_TEST_EMAIL,
  useRestrictedDashboardAccount,
} from '../../test/utils/restricted-dashboard.js';
import {
  HDS_ONLY_EMAILS,
  hasRestrictedDashboard,
  isHdsOnly,
} from './special-accounts.js';

describe.each([
  ['isHdsOnly', isHdsOnly, HDS_ONLY_EMAILS[0]],
  ['hasRestrictedDashboard', hasRestrictedDashboard, RESTRICTED_TEST_EMAIL],
] as const)('%s', (_name, check, listed) => {
  useRestrictedDashboardAccount();

  it.each([
    ['tal cual', listed],
    ['con mayúsculas y espacios', `  ${listed.toUpperCase()} `],
  ])('un correo de la lista sí (%s)', (_case, email) => {
    expect(check(buildUser({ email }))).toBe(true);
  });

  it.each([
    buildUser(),
    buildSupervisor(),
    buildAdmin(),
    buildUser({ email: undefined }),
  ])('cualquier otro usuario no', (user) => {
    expect(check(user)).toBe(false);
  });
});

it('glora@hadainternational.com ve todos los tipos en su dashboard', () => {
  expect(
    hasRestrictedDashboard(buildUser({ email: 'glora@hadainternational.com' })),
  ).toBe(false);
});
