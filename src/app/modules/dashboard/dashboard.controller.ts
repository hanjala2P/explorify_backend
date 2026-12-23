import { Request, Response } from 'express'
import { catchAsync } from '../../utils/catchAsync'
import { sendResponse } from '../../utils/sendResponse'
import { DashboardService } from './dashboard.service'
import { MESSAGES } from '../../constants/messages'

const HTTP_OK = 200

const getOverviewStats = catchAsync(async (_req: Request, res: Response) => {
  const result = await DashboardService.getOverviewStats()

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.FETCHED,
    data: result,
  })
})

const getTodayOperations = catchAsync(async (_req: Request, res: Response) => {
  const result = await DashboardService.getTodayOperations()

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.FETCHED,
    data: result,
  })
})

const getRevenueReport = catchAsync(async (req: Request, res: Response) => {
  const query = req.query as unknown as { fromDate?: string; toDate?: string }
  const result = await DashboardService.getRevenueReport(query)

  sendResponse(res, {
    success: true,
    statusCode: HTTP_OK,
    message: MESSAGES.COMMON.FETCHED,
    data: result,
  })
})

export const DashboardController = {
  getOverviewStats,
  getTodayOperations,
  getRevenueReport,
}
