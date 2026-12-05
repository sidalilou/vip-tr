CREATE TYPE "BookingStatus" AS ENUM ('REQUESTED','QUOTED','CONFIRMED','CANCELLED','COMPLETED');
CREATE TABLE "Booking" (
"id" TEXT NOT NULL,"reference" TEXT NOT NULL,"status" "BookingStatus" NOT NULL DEFAULT 'REQUESTED',
"input" JSONB NOT NULL,"vehicle" JSONB NOT NULL,"pickupAt" TIMESTAMPTZ(3) NOT NULL,"endAt" TIMESTAMPTZ(3),
"timezone" TEXT NOT NULL,"email" TEXT NOT NULL,"quoteCents" INTEGER,"currency" TEXT NOT NULL DEFAULT 'USD',
"internalNotes" TEXT NOT NULL DEFAULT '',"version" INTEGER NOT NULL DEFAULT 1,
"availabilityCheckedAt" TIMESTAMPTZ(3),
"createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMPTZ(3) NOT NULL,
CONSTRAINT "Booking_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "Booking_reference_key" ON "Booking"("reference");
CREATE INDEX "Booking_status_createdAt_idx" ON "Booking"("status","createdAt");
CREATE INDEX "Booking_pickupAt_idx" ON "Booking"("pickupAt");
CREATE INDEX "Booking_email_idx" ON "Booking"("email");
CREATE TABLE "AdminSession" ("tokenHash" TEXT NOT NULL,"expiresAt" TIMESTAMPTZ(3) NOT NULL,"createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "AdminSession_pkey" PRIMARY KEY ("tokenHash"));
CREATE INDEX "AdminSession_expiresAt_idx" ON "AdminSession"("expiresAt");
CREATE TABLE "Notification" (
"id" TEXT NOT NULL,"bookingId" TEXT NOT NULL,"audience" TEXT NOT NULL,"status" TEXT NOT NULL DEFAULT 'PENDING',
"subject" TEXT NOT NULL,"body" TEXT NOT NULL,"attempts" INTEGER NOT NULL DEFAULT 0,"lastError" TEXT,
"createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMPTZ(3) NOT NULL,
CONSTRAINT "Notification_pkey" PRIMARY KEY ("id"));
CREATE INDEX "Notification_status_createdAt_idx" ON "Notification"("status","createdAt");
CREATE INDEX "Notification_bookingId_idx" ON "Notification"("bookingId");
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
