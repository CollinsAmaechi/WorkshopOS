"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const workshop_middleware_1 = require("../middleware/workshop.middleware");
const work_order_controller_1 = require("../controllers/work-order.controller");
const router = (0, express_1.Router)();
const workshopAccess = [
    auth_middleware_1.authenticate,
    workshop_middleware_1.workshopExists,
    workshop_middleware_1.userBelongsToWorkshop,
];
// Create a work order: OWNER and MANAGER
router.post("/workshops/:workshopId/work-orders", ...workshopAccess, (0, workshop_middleware_1.hasWorkshopPermission)("MANAGER"), work_order_controller_1.createWorkOrder);
// List work orders: all workshop members
router.get("/workshops/:workshopId/work-orders", ...workshopAccess, work_order_controller_1.getWorkOrders);
// View a work order: all workshop members
router.get("/workshops/:workshopId/work-orders/:workOrderId", ...workshopAccess, work_order_controller_1.getWorkOrderById);
// Update work order details: OWNER and MANAGER
router.patch("/workshops/:workshopId/work-orders/:workOrderId", ...workshopAccess, (0, workshop_middleware_1.hasWorkshopPermission)("MANAGER"), work_order_controller_1.updateWorkOrder);
// Update work order status: OWNER, MANAGER and TECHNICIAN
router.patch("/workshops/:workshopId/work-orders/:workOrderId/status", ...workshopAccess, (0, workshop_middleware_1.hasWorkshopPermission)("TECHNICIAN"), work_order_controller_1.updateWorkOrderStatus);
// Delete work order: OWNER and MANAGER
router.delete("/workshops/:workshopId/work-orders/:workOrderId", ...workshopAccess, (0, workshop_middleware_1.hasWorkshopPermission)("MANAGER"), work_order_controller_1.deleteWorkOrder);
exports.default = router;
//# sourceMappingURL=work-order.routes.js.map