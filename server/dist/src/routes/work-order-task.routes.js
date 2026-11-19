"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const workshop_middleware_1 = require("../middleware/workshop.middleware");
const work_order_task_controller_1 = require("../controllers/work-order-task.controller");
const router = (0, express_1.Router)();
const workshopAccess = [
    auth_middleware_1.authenticate,
    workshop_middleware_1.workshopExists,
    workshop_middleware_1.userBelongsToWorkshop,
];
router.post("/workshops/:workshopId/work-orders/:workOrderId/tasks", ...workshopAccess, (0, workshop_middleware_1.hasWorkshopPermission)("MANAGER"), work_order_task_controller_1.createWorkOrderTask);
router.get("/workshops/:workshopId/work-orders/:workOrderId/tasks", ...workshopAccess, work_order_task_controller_1.getWorkOrderTasks);
router.get("/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId", ...workshopAccess, work_order_task_controller_1.getWorkOrderTaskById);
router.patch("/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId", ...workshopAccess, (0, workshop_middleware_1.hasWorkshopPermission)("MANAGER"), work_order_task_controller_1.updateWorkOrderTask);
router.patch("/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId/status", ...workshopAccess, (0, workshop_middleware_1.hasWorkshopPermission)("TECHNICIAN"), work_order_task_controller_1.updateWorkOrderTaskStatus);
router.delete("/workshops/:workshopId/work-orders/:workOrderId/tasks/:taskId", ...workshopAccess, (0, workshop_middleware_1.hasWorkshopPermission)("MANAGER"), work_order_task_controller_1.deleteWorkOrderTask);
exports.default = router;
//# sourceMappingURL=work-order-task.routes.js.map