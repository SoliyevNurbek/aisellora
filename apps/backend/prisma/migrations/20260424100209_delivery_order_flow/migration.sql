/*
  Warnings:

  - You are about to drop the column `amount` on the `Order` table. All the data in the column will be lost.
  - The `status` column on the `Order` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Added the required column `deliveryType` to the `Order` table without a default value. This is not possible if the table is not empty.
  - Added the required column `products` to the `Order` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "SellerRole" AS ENUM ('ADMIN', 'SELLER');

-- CreateEnum
CREATE TYPE "DeliveryType" AS ENUM ('pickup', 'delivery');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('new', 'confirmed', 'preparing', 'delivering', 'ready_for_pickup', 'completed', 'cancelled');

-- AlterTable
ALTER TABLE "BusinessProfile" ADD COLUMN     "baseDeliveryFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "deliveryEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "deliveryZones" TEXT[],
ADD COLUMN     "estimatedDeliveryTime" TEXT,
ADD COLUMN     "freeDeliveryThreshold" DECIMAL(10,2),
ADD COLUMN     "pickupEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "pickupPreparationTime" TEXT,
ADD COLUMN     "storeAddress" TEXT,
ADD COLUMN     "storeLocationLat" DECIMAL(9,6),
ADD COLUMN     "storeLocationLng" DECIMAL(9,6);

-- AlterTable
ALTER TABLE "Order" DROP COLUMN "amount",
ADD COLUMN     "customerAddress" TEXT,
ADD COLUMN     "customerLocationLat" DECIMAL(9,6),
ADD COLUMN     "customerLocationLng" DECIMAL(9,6),
ADD COLUMN     "deliveryFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "deliveryType" "DeliveryType" NOT NULL,
ADD COLUMN     "estimatedDeliveryTime" TEXT,
ADD COLUMN     "pickupTime" TEXT,
ADD COLUMN     "products" JSONB NOT NULL,
ADD COLUMN     "subtotal" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "totalPrice" DECIMAL(10,2) NOT NULL DEFAULT 0,
DROP COLUMN "status",
ADD COLUMN     "status" "OrderStatus" NOT NULL DEFAULT 'new';

-- AlterTable
ALTER TABLE "Seller" ADD COLUMN     "role" "SellerRole" NOT NULL DEFAULT 'SELLER';

-- CreateTable
CREATE TABLE "OrderDraft" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "productNames" TEXT[],
    "subtotal" DECIMAL(10,2),
    "deliveryType" "DeliveryType",
    "customerAddress" TEXT,
    "customerLocationLat" DECIMAL(9,6),
    "customerLocationLng" DECIMAL(9,6),
    "deliveryFee" DECIMAL(10,2),
    "estimatedDeliveryTime" TEXT,
    "pickupTime" TEXT,
    "currentStep" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrderDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OrderDraft_customerId_key" ON "OrderDraft"("customerId");

-- AddForeignKey
ALTER TABLE "OrderDraft" ADD CONSTRAINT "OrderDraft_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Seller"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderDraft" ADD CONSTRAINT "OrderDraft_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
