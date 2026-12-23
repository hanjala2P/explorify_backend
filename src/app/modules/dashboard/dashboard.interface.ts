export interface IDashboardOverview {
  totalRooms: number
  availableRooms: number
  occupiedRooms: number
  cleaningRooms: number
  reservedRooms: number
  maintenanceRooms: number
  totalBookings: number
  pendingBookings: number
  confirmedBookings: number
  checkedInBookings: number
  checkedOutBookings: number
  cancelledBookings: number
  totalRevenue: number
  todayRevenue: number
  currentMonthRevenue: number
  totalDueFromInvoices: number
  pendingAdvanceBookings: number
  averageRating: number
  totalReviews: number
}

export interface IDashboardOperations {
  todayCheckIns: number
  todayCheckOuts: number
  unpaidLargeBookings: Array<{
    bookingId: string
    bookingCode: string
    userName: string
    roomNumber: string
    advanceRequired: number
    isAdvancePaid: boolean
  }>
}

export interface IRevenueReportQuery {
  fromDate?: string
  toDate?: string
}

export interface IRevenueReportResponse {
  totalRevenue: number
  transactionCount: number
  breakdownByMethod: Array<{
    paymentMethod: string
    amount: number
    count: number
  }>
}

export interface IPaymentMethodBreakdown {
  paymentMethod: string
  amount: number
  count: number
}