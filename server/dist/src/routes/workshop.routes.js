"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const workshop_controller_1 = require("../controllers/workshop.controller");
const auth_middleware_1 = require("../middleware/auth.middleware");
const workshop_middleware_1 = require("../middleware/workshop.middleware");
const router = (0, express_1.Router)();
// Workshop creation
router.post("/workshops", auth_middleware_1.authenticate, workshop_controller_1.createWorkshop);
// Workshop retrieval
router.get("/workshops", auth_middleware_1.authenticate, workshop_controller_1.getWorkshops);
router.get("/workshops/:workshopId", auth_middleware_1.authenticate, workshop_middleware_1.workshopExists, workshop_middleware_1.userBelongsToWorkshop, workshop_controller_1.getWorkshopById);
// Workshop membership management
router.post("/workshops/:workshopId/members", auth_middleware_1.authenticate, workshop_middleware_1.workshopExists, workshop_middleware_1.userBelongsToWorkshop, (0, workshop_middleware_1.hasWorkshopPermission)("OWNER"), workshop_controller_1.createWorkshopMembership);
router.get("/workshops/:workshopId/members", auth_middleware_1.authenticate, workshop_middleware_1.workshopExists, workshop_middleware_1.userBelongsToWorkshop, workshop_controller_1.getWorkshopMemberships);
exports.default = router;
//# sourceMappingURL=workshop.routes.js.map