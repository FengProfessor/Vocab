'use client';

import dynamic from 'next/dynamic';
import { useStudentContext } from '@/components/student/StudentProvider';

const ActionSelectionModal = dynamic(
  () => import('@/components/student/ActionSelectionModal').then((m) => m.ActionSelectionModal),
  { ssr: false },
);

export function GlobalReviewModal() {
  const studentCtx = useStudentContext();
  if (!studentCtx?.reviewModal.open) return null;

  const { reviewModal, closeReviewModal, wordSummary } = studentCtx;
  return (
    <ActionSelectionModal
      type={reviewModal.type}
      onClose={closeReviewModal}
      reviewDueCount={reviewModal.reviewDueCount ?? wordSummary.reviewDueCount}
      newCount={reviewModal.newCount ?? wordSummary.newCount}
      currentClassScope={
        reviewModal.classroomId !== undefined
          ? reviewModal.classroomId
          : wordSummary.classroomId
      }
    />
  );
}
