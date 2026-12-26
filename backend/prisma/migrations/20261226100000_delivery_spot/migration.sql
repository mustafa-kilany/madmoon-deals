-- The exact delivery place, when the buyer shares it, so the driver's map opens at the door.
ALTER TABLE "Order" ADD COLUMN "deliveryLat" DOUBLE PRECISION,
ADD COLUMN "deliveryLng" DOUBLE PRECISION;
