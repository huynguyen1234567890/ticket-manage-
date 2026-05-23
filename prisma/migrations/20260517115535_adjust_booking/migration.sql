/*
  Warnings:

  - Added the required column `count` to the `Booking` table without a default value. This is not possible if the table is not empty.
  - Added the required column `ticket_typ` to the `Booking` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "count" INTEGER NOT NULL,
ADD COLUMN     "ticket_typ" "Ticket_name" NOT NULL;
