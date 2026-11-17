import type { EmployeeFeedbackDto } from '../types/index.ts'
import { request, unpackList } from './httpClient.ts'

export const feedbackService = {
  // Employee submits feedback
  async submitFeedback(
    feedback: Omit<EmployeeFeedbackDto, 'id' | 'submittedAt' | 'status'>,
  ): Promise<EmployeeFeedbackDto> {
    return await request<EmployeeFeedbackDto>('/api/Feedback', {
      method: 'POST',
      body: JSON.stringify({
        category: feedback.category,
        subject: feedback.subject,
        message: feedback.message,
        rating: feedback.rating,
        isAnonymous: feedback.isAnonymous,
      }),
    })
  },

  // Admin retrieves feedback from SQL Server
  async getFeedbacks(): Promise<EmployeeFeedbackDto[]> {
    const res = await request<EmployeeFeedbackDto[]>('/api/Feedback')
    return unpackList<EmployeeFeedbackDto>(res)
  },

  // Admin updates feedback status
  async updateFeedbackStatus(
    id: string,
    status: 'New' | 'Reviewed' | 'Resolved',
    adminNotes?: string,
  ): Promise<void> {
    await request(`/api/Feedback/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, adminNotes }),
    })
  },

  // Admin deletes feedback
  async deleteFeedback(id: string): Promise<void> {
    await request(`/api/Feedback/${id}`, {
      method: 'DELETE',
    })
  },
}