
import { Request, Response } from "express";
import { Prisma, WorkOrderStatus } from "@prisma/client";
import { ZodError } from "zod";

import {
  createWorkOrderTaskSchema,
  updateWorkOrderTaskSchema,
  updateWorkOrderTaskStatusSchema,
} from "../validations/work-order-task.validation";

import {
  WorkOrderTaskServiceError,
  createWorkOrderTask as createTaskService,
  getWorkOrderTasks as getTasksService,
  getWorkOrderTaskById as getTaskByIdService,
  updateWorkOrderTask as updateTaskService,
  updateWorkOrderTaskStatus as updateTaskStatusService,
  deleteWorkOrderTask as deleteTaskService,
} from "../services/work-order-task.service";

function handleError(error: unknown, res: Response) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: error.issues,
    });
  }

  if (error instanceof WorkOrderTaskServiceError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "This record already exists",
      });
    }

    if (error.code === "P2003") {
      return res.status(400).json({
        success: false,
        message: "Referenced record was not found",
      });
    }
  }

  console.error("Work order task error:", error);

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
}

export async function createWorkOrderTask(req: Request, res: Response) {
  try {
    const input = createWorkOrderTaskSchema.parse(req.body);

    const task = await createTaskService(
      input,
      req.workshop!.id,
      req.params.workOrderId,
      req.user!.id
    );

    return res.status(201).json({
      success: true,
      message: "Task created successfully",
      data: task,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

export async function getWorkOrderTasks(req: Request, res: Response) {
  try {
    const tasks = await getTasksService(
      req.workshop!.id,
      req.params.workOrderId,
      req.user!.id,
      req.userMembership!.role
    );

    return res.status(200).json({
      success: true,
      data: tasks,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

export async function getWorkOrderTaskById(req: Request, res: Response) {
  try {
    const task = await getTaskByIdService(
      req.workshop!.id,
      req.params.workOrderId,
      req.params.taskId,
      req.user!.id,
      req.userMembership!.role
    );

    return res.status(200).json({
      success: true,
      data: task,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

export async function updateWorkOrderTask(req: Request, res: Response) {
  try {
    const input = updateWorkOrderTaskSchema.parse(req.body);

    const task = await updateTaskService(
      input,
      req.workshop!.id,
      req.params.workOrderId,
      req.params.taskId,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      message: "Task updated successfully",
      data: task,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

export async function updateWorkOrderTaskStatus(req: Request, res: Response) {
  try {
    const { status } = updateWorkOrderTaskStatusSchema.parse(req.body);

    const task = await updateTaskStatusService(
      req.workshop!.id,
      req.params.workOrderId,
      req.params.taskId,
      req.user!.id,
      req.userMembership!.role,
      status as WorkOrderStatus
    );

    return res.status(200).json({
      success: true,
      message: "Task status updated successfully",
      data: task,
    });
  } catch (error) {
    return handleError(error, res);
  }
}

export async function deleteWorkOrderTask(req: Request, res: Response) {
  try {
    const result = await deleteTaskService(
      req.workshop!.id,
      req.params.workOrderId,
      req.params.taskId,
      req.user!.id
    );

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return handleError(error, res);
  }
}
