ALTER TABLE "Booking"
  ADD COLUMN "chauffeur" TEXT,
  ADD COLUMN "vehicleCode" TEXT,
  ADD COLUMN "phase" TEXT NOT NULL DEFAULT 'SCHEDULED' CHECK ("phase" IN ('SCHEDULED','EN_ROUTE','ARRIVED','ONBOARD')),
  ADD COLUMN "rating" INTEGER CHECK ("rating" BETWEEN 1 AND 5),
  ADD COLUMN "tipPercent" INTEGER CHECK ("tipPercent" IN (0,10,15,20));

CREATE TABLE "TripMessage" (
  "id" TEXT PRIMARY KEY,
  "bookingId" TEXT NOT NULL REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "sender" TEXT NOT NULL CHECK ("sender" IN ('GUEST','DISPATCH')),
  "text" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "TripMessage_bookingId_createdAt_idx" ON "TripMessage"("bookingId","createdAt");
