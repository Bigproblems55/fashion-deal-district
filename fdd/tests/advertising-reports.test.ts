import { advertisingReports } from '../lib/advertising-reports';

test.each([
  ['Free', 'bronze'],
  ['Bronze', 'bronze'],
  ['Silver', 'silver'],
  ['Gold', 'full'],
  ['Platinum', 'full'],
  ['Diamond', 'full'],
])('%s retains the correct report access', (tier, accessLevel) => {
  const subscriptions = tier === 'Free' ? [] : [{ tier, endsAt: new Date() }];
  expect(advertisingReports(subscriptions)).toMatchObject({
    currentPackage: tier,
    accessLevel,
  });
});

test('the displayed plan and expiration match the highest active tier', () => {
  const endsAt = new Date('2027-02-01');
  expect(
    advertisingReports([
      { tier: 'Bronze', endsAt: new Date('2027-06-01') },
      { tier: 'gold', endsAt },
    ]),
  ).toMatchObject({
    currentPackage: 'Gold',
    packageEndsAt: endsAt,
    accessLevel: 'full',
  });
});
