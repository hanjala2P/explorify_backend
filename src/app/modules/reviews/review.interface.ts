export interface ICreateReviewPayload {
  bookingId: string;
  rating: number;
  title?: string;
  comment: string;
}

export interface IUpdateReviewPayload {
  rating?: number;
  title?: string;
  comment?: string;
}

export interface IAdminReplyReviewPayload {
  adminReply: string;
}

export interface IReviewFilterRequest {
  page?: number;
  limit?: number;
  rating?: number;
  bookingId?: string;
  userId?: string;
}

export interface IReviewResponse {
  id: string;
  bookingId: string;
  roomId: string;
  userId: string;
  rating: number;
  title?: string;
  comment: string;
  adminReply?: string;
  repliedAt?: string | null;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  reviewer: {
    id: string;
    fullName: string;
  };
  room: {
    id: string;
    roomNumber: string;
  };
}