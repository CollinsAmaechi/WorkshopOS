"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const work_order_assignment_controller_1 = require("../controllers/work-order-assignment.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const workshop_middleware_1 = require("../middleware/workshop.middleware");
const router = (0, express_1.Router)();
const workshopAccess = [
    auth_middleware_1.authenticate,
    workshop_middleware_1.workshopExists,
    workshop_middleware_1.userBelongsToWorkshop,
];
// Technician requests an available work order.
router.post("/workshops/:workshopId/work-orders/:workOrderId/requests", ...workshopAccess, (0, workshop_middleware_1.hasWorkshopPermission)("TECHNICIAN"), work_order_assignment_controller_1.requestWorkOrder);
// Technician views their own assignment requests.
router.get("/workshops/:workshopId/my-assignment-requests", ...workshopAccess, (0, workshop_middleware_1.hasWorkshopPermission)("TECHNICIAN"), work_order_assignment_controller_1.getMyAssignmentRequests);
// OWNER/MANAGER views all assignment requests.
router.get("/workshops/:workshopId/assignment-requests", ...workshopAccess, (0, workshop_middleware_1.hasWorkshopPermission)("MANAGER"), work_order_assignment_controller_1.getAssignmentRequests);
// OWNER/MANAGER approves an assignment request.
router.patch("/workshops/:workshopId/assignment-requests/:requestId/approve", ...workshopAccess, (0, workshop_middleware_1.hasWorkshopPermission)("MANAGER"), work_order_assignment_controller_1.approveAssignmentRequest);
// OWNER/MANAGER rejects an assignment request.
router.patch("/workshops/:workshopId/assignment-requests/:requestId/reject", ...workshopAccess, (0, workshop_middleware_1.hasWorkshopPermission)("MANAGER"), work_order_assignment_controller_1.rejectAssignmentRequest);
exports.default = router;
//# sourceMappingURL=work-order-assignment.routes.js.map