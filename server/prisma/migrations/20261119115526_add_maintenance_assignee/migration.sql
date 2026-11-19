-- AlterTable
ALTER TABLE "MaintenanceRecord" ADD COLUMN     "assignedToId" UUID;

-- CreateIndex
CREATE INDEX "MaintenanceRecord_assignedToId_idx" ON "MaintenanceRecord"("assignedToId");

-- AddForeignKey
ALTER TABLE "MaintenanceRecord" ADD CONSTRAINT "MaintenanceRecord_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
