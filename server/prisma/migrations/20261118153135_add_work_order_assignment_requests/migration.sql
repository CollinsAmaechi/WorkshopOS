-- CreateEnum
CREATE TYPE "TechWorkOrderAssignmentRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "WorkOrderAssignmentRequest" (
    "id" UUID NOT NULL,
    "workOrderId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "status" "TechWorkOrderAssignmentRequestStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkOrderAssignmentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WorkOrderAssignmentRequest_workOrderId_idx" ON "WorkOrderAssignmentRequest"("workOrderId");

-- CreateIndex
CREATE INDEX "WorkOrderAssignmentRequest_userId_idx" ON "WorkOrderAssignmentRequest"("userId");

-- CreateIndex
CREATE INDEX "WorkOrderAssignmentRequest_status_idx" ON "WorkOrderAssignmentRequest"("status");

-- CreateIndex
CREATE UNIQUE INDEX "WorkOrderAssignmentRequest_workOrderId_userId_key" ON "WorkOrderAssignmentRequest"("workOrderId", "userId");

-- AddForeignKey
ALTER TABLE "WorkOrderAssignmentRequest" ADD CONSTRAINT "WorkOrderAssignmentRequest_workOrderId_fkey" FOREIGN KEY ("workOrderId") REFERENCES "WorkOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkOrderAssignmentRequest" ADD CONSTRAINT "WorkOrderAssignmentRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
