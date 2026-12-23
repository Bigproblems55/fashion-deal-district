UPDATE "Coupon"
SET "code" = 'VIP20'
WHERE "code" = '100VIP20'
  AND NOT EXISTS (SELECT 1 FROM "Coupon" WHERE "code" = 'VIP20');

DELETE FROM "Coupon"
WHERE "code" = '100VIP20';

INSERT INTO "Coupon" ("id", "code", "percentOff", "availableAt", "expiresAt", "updatedAt")
VALUES ('00000000-0000-4000-8000-000000000020', 'VIP20', 20, CURRENT_TIMESTAMP, '2099-12-31 23:59:59', CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO UPDATE
SET "percentOff" = 20,
    "expiresAt" = '2099-12-31 23:59:59',
    "updatedAt" = CURRENT_TIMESTAMP;
